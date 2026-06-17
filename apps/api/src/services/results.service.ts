import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from "drizzle-orm";
import {
  FIELD_REGISTRY,
  answerToText,
  buildFunnel,
  byPosition,
  csvCell,
  summarizeField,
  type AnswerValue,
  type InsightsDto,
  type InsightsPeriod,
  type MetricWithDelta,
  type ResponseRowDto,
  type ResponsesPageDto,
  type ResponsesQuery,
  type SummaryDto,
  type SummaryFieldDto,
  type WorkspaceInsightsDto,
} from "@qub/shared";
import { insightsWindow, deltaPct, normalizeSource } from "./forms/insights-util";
import { db } from "../db/client";
import {
  answers as answersTable,
  fields as fieldsTable,
  formVariables,
  formViewEvents,
  forms,
  hiddenFields as hiddenFieldsTable,
  responseFieldViews,
  responses,
} from "../db/schema/index";
import { getFormForUser } from "./forms/form.service";
import { notFound } from "../http/errors";

type FieldRow = typeof fieldsTable.$inferSelect;
type ResponseRow = typeof responses.$inferSelect;

async function orderedFields(formId: string): Promise<FieldRow[]> {
  const rows = await db.select().from(fieldsTable).where(eq(fieldsTable.formId, formId));
  return byPosition(rows);
}

/* ------------------------------- Insights ------------------------------- */

export async function getInsights(userId: string, formId: string): Promise<InsightsDto> {
  await getFormForUser(userId, formId);

  const [eventRows, [agg], series, answeredRows, reachedRows, fields] = await Promise.all([
    db
      .select({ kind: formViewEvents.kind, n: sql<number>`cast(count(*) as int)` })
      .from(formViewEvents)
      .where(eq(formViewEvents.formId, formId))
      .groupBy(formViewEvents.kind),
    db
      .select({
        completed: sql<number>`cast(count(*) filter (where ${responses.status} = 'completed') as int)`,
        avg: sql<number>`coalesce(avg(${responses.durationSeconds}) filter (where ${responses.status} = 'completed'), 0)`,
      })
      .from(responses)
      .where(eq(responses.formId, formId)),
    db
      .select({
        date: sql<string>`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`,
        n: sql<number>`cast(count(*) as int)`,
      })
      .from(responses)
      .where(and(eq(responses.formId, formId), eq(responses.status, "completed")))
      .groupBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`)
      .orderBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`),
    // answered: distinct responses (partial + completed) that answered each field
    db
      .select({
        fieldRef: answersTable.fieldRef,
        n: sql<number>`cast(count(distinct ${answersTable.responseId}) as int)`,
      })
      .from(answersTable)
      .innerJoin(responses, eq(responses.id, answersTable.responseId))
      .where(eq(responses.formId, formId))
      .groupBy(answersTable.fieldRef),
    // reached: distinct responses that viewed each field (path-aware)
    db
      .select({
        fieldRef: responseFieldViews.fieldRef,
        n: sql<number>`cast(count(distinct ${responseFieldViews.responseId}) as int)`,
      })
      .from(responseFieldViews)
      .innerJoin(responses, eq(responses.id, responseFieldViews.responseId))
      .where(eq(responses.formId, formId))
      .groupBy(responseFieldViews.fieldRef),
    orderedFields(formId),
  ]);

  const events = new Map(eventRows.map((e) => [e.kind, e.n]));
  const views = events.get("view") ?? 0;
  const starts = events.get("start") ?? 0;
  const submissions = agg?.completed ?? 0;

  const answeredByRef = new Map(answeredRows.map((r) => [r.fieldRef, r.n]));
  const reachedByRef = new Map(reachedRows.map((r) => [r.fieldRef, r.n]));

  const funnel = buildFunnel(
    fields.map((f) => ({ ref: f.ref, title: f.title, type: f.type })),
    reachedByRef,
    answeredByRef,
  );

  return {
    views,
    starts,
    submissions,
    completionRate: starts > 0 ? Math.round((submissions / starts) * 100) : 0,
    avgDurationSeconds: Math.round(Number(agg?.avg ?? 0)),
    timeSeries: series.map((s) => ({ date: s.date, submissions: s.n })),
    funnel,
  };
}

export async function getWorkspaceInsights(
  workspaceId: string,
  period: InsightsPeriod,
): Promise<WorkspaceInsightsDto> {
  const formRows = await db
    .select({ id: forms.id, title: forms.title })
    .from(forms)
    .where(and(eq(forms.workspaceId, workspaceId), isNull(forms.deletedAt)));
  const ids = formRows.map((f) => f.id);
  const titleById = new Map(formRows.map((f) => [f.id, f.title]));

  const zeroMetric: MetricWithDelta = { value: 0, deltaPct: null };
  if (ids.length === 0) {
    return {
      period,
      totals: {
        views: zeroMetric,
        starts: zeroMetric,
        submissions: zeroMetric,
        startRate: zeroMetric,
        completionRate: zeroMetric,
        abandonmentRate: zeroMetric,
        avgDurationSeconds: 0,
      },
      funnel: { views: 0, starts: 0, submissions: 0 },
      devices: [],
      timeSeries: [],
      topSources: [],
      topForms: [],
    };
  }

  const win = insightsWindow(period);

  // Window-bounded view/start counts for a [from,to) range (null bound = open).
  async function eventCounts(from: Date | null, to: Date | null) {
    const filters = [inArray(formViewEvents.formId, ids)];
    if (from) filters.push(gte(formViewEvents.occurredAt, from));
    if (to) filters.push(lt(formViewEvents.occurredAt, to));
    const rows = await db
      .select({ kind: formViewEvents.kind, n: sql<number>`cast(count(*) as int)` })
      .from(formViewEvents)
      .where(and(...filters))
      .groupBy(formViewEvents.kind);
    const m = new Map(rows.map((r) => [r.kind, r.n]));
    return { views: m.get("view") ?? 0, starts: m.get("start") ?? 0 };
  }

  // Window-bounded completed-response count + avg duration.
  async function submissionAgg(from: Date | null, to: Date | null) {
    const filters = [inArray(responses.formId, ids), eq(responses.status, "completed")];
    if (from) filters.push(gte(responses.submittedAt, from));
    if (to) filters.push(lt(responses.submittedAt, to));
    const [row] = await db
      .select({
        completed: sql<number>`cast(count(*) as int)`,
        avg: sql<number>`coalesce(avg(${responses.durationSeconds}), 0)`,
      })
      .from(responses)
      .where(and(...filters));
    return { submissions: row?.completed ?? 0, avg: Number(row?.avg ?? 0) };
  }

  const curFrom = win?.from ?? null;
  const [
    curEvents,
    curSub,
    prevEvents,
    prevSub,
    deviceRows,
    viewSeries,
    startSeries,
    subSeries,
    sourceRows,
    perFormEvents,
    perFormSubmissions,
  ] =
    await Promise.all([
      eventCounts(curFrom, null),
      submissionAgg(curFrom, null),
      win ? eventCounts(win.prevFrom, win.prevTo) : Promise.resolve({ views: 0, starts: 0 }),
      win ? submissionAgg(win.prevFrom, win.prevTo) : Promise.resolve({ submissions: 0, avg: 0 }),
      (() => {
        const f = [inArray(formViewEvents.formId, ids), eq(formViewEvents.kind, "view")];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({
            device: sql<string>`coalesce(${formViewEvents.deviceType}, 'unknown')`,
            n: sql<number>`cast(count(*) as int)`,
          })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(sql`coalesce(${formViewEvents.deviceType}, 'unknown')`);
      })(),
      (() => {
        const f = [inArray(formViewEvents.formId, ids), eq(formViewEvents.kind, "view")];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({ date: sql<string>`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`, n: sql<number>`cast(count(*) as int)` })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(sql`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`);
      })(),
      (() => {
        const f = [inArray(formViewEvents.formId, ids), eq(formViewEvents.kind, "start")];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({
            date: sql<string>`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`,
            n: sql<number>`cast(count(*) as int)`,
          })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(sql`to_char(${formViewEvents.occurredAt}, 'YYYY-MM-DD')`);
      })(),
      (() => {
        const f = [inArray(responses.formId, ids), eq(responses.status, "completed")];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({ date: sql<string>`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`, n: sql<number>`cast(count(*) as int)` })
          .from(responses)
          .where(and(...f))
          .groupBy(sql`to_char(${responses.submittedAt}, 'YYYY-MM-DD')`);
      })(),
      (() => {
        const f = [inArray(responses.formId, ids), eq(responses.status, "completed")];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({ referer: sql<string | null>`${responses.metadata}->>'referer'`, n: sql<number>`cast(count(*) as int)` })
          .from(responses)
          .where(and(...f))
          .groupBy(sql`${responses.metadata}->>'referer'`);
      })(),
      (() => {
        const f = [inArray(formViewEvents.formId, ids)];
        if (curFrom) f.push(gte(formViewEvents.occurredAt, curFrom));
        return db
          .select({
            formId: formViewEvents.formId,
            kind: formViewEvents.kind,
            n: sql<number>`cast(count(*) as int)`,
          })
          .from(formViewEvents)
          .where(and(...f))
          .groupBy(formViewEvents.formId, formViewEvents.kind);
      })(),
      (() => {
        const f = [inArray(responses.formId, ids), eq(responses.status, "completed")];
        if (curFrom) f.push(gte(responses.submittedAt, curFrom));
        return db
          .select({
            formId: responses.formId,
            n: sql<number>`cast(count(*) as int)`,
          })
          .from(responses)
          .where(and(...f))
          .groupBy(responses.formId);
      })(),
    ]);

  const rate = (numerator: number, denominator: number) =>
    denominator > 0 ? Math.min(Math.round((numerator / denominator) * 100), 100) : 0;
  const curStartRate = rate(curEvents.starts, curEvents.views);
  const prevStartRate = rate(prevEvents.starts, prevEvents.views);
  const curCompletion = rate(curSub.submissions, curEvents.starts);
  const prevCompletion = rate(prevSub.submissions, prevEvents.starts);
  const curAbandonment = rate(Math.max(curEvents.starts - curSub.submissions, 0), curEvents.starts);
  const prevAbandonment = rate(Math.max(prevEvents.starts - prevSub.submissions, 0), prevEvents.starts);
  const metric = (value: number, prev: number): MetricWithDelta => ({
    value,
    deltaPct: win ? deltaPct(value, prev) : null,
  });

  const dates = new Set<string>([
    ...viewSeries.map((s) => s.date),
    ...startSeries.map((s) => s.date),
    ...subSeries.map((s) => s.date),
  ]);
  const viewByDate = new Map(viewSeries.map((s) => [s.date, s.n]));
  const startByDate = new Map(startSeries.map((s) => [s.date, s.n]));
  const subByDate = new Map(subSeries.map((s) => [s.date, s.n]));
  const timeSeries = [...dates]
    .sort()
    .map((date) => ({
      date,
      views: viewByDate.get(date) ?? 0,
      starts: startByDate.get(date) ?? 0,
      submissions: subByDate.get(date) ?? 0,
    }));

  const sources = new Map<string, number>();
  for (const r of sourceRows) {
    const key = normalizeSource(r.referer);
    sources.set(key, (sources.get(key) ?? 0) + r.n);
  }
  const topSources = [...sources.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const eventsByForm = new Map<string, { views: number; starts: number }>();
  for (const row of perFormEvents) {
    const counts = eventsByForm.get(row.formId) ?? { views: 0, starts: 0 };
    if (row.kind === "view") counts.views = row.n;
    if (row.kind === "start") counts.starts = row.n;
    eventsByForm.set(row.formId, counts);
  }
  const submissionsByForm = new Map(perFormSubmissions.map((row) => [row.formId, row.n]));
  const topForms = formRows
    .map((form) => {
      const events = eventsByForm.get(form.id) ?? { views: 0, starts: 0 };
      const submissions = submissionsByForm.get(form.id) ?? 0;
      return {
        id: form.id,
        title: titleById.get(form.id) ?? "Untitled form",
        views: events.views,
        starts: events.starts,
        submissions,
        completionRate: rate(submissions, events.starts),
      };
    })
    .filter((form) => form.views > 0 || form.starts > 0 || form.submissions > 0)
    .sort((a, b) => b.submissions - a.submissions || b.starts - a.starts || b.views - a.views)
    .slice(0, 10);

  return {
    period,
    totals: {
      views: metric(curEvents.views, prevEvents.views),
      starts: metric(curEvents.starts, prevEvents.starts),
      submissions: metric(curSub.submissions, prevSub.submissions),
      startRate: metric(curStartRate, prevStartRate),
      completionRate: metric(curCompletion, prevCompletion),
      abandonmentRate: metric(curAbandonment, prevAbandonment),
      avgDurationSeconds: Math.round(curSub.avg),
    },
    funnel: { views: curEvents.views, starts: curEvents.starts, submissions: curSub.submissions },
    devices: deviceRows.map((d) => ({ device: d.device, count: d.n })).sort((a, b) => b.count - a.count),
    timeSeries,
    topSources,
    topForms,
  };
}

/* -------------------------------- Summary -------------------------------- */

export async function getSummary(userId: string, formId: string): Promise<SummaryDto> {
  await getFormForUser(userId, formId);
  const fields = await orderedFields(formId);

  const rows = await db
    .select({ fieldRef: answersTable.fieldRef, value: answersTable.value })
    .from(answersTable)
    .innerJoin(responses, eq(responses.id, answersTable.responseId))
    .where(and(eq(responses.formId, formId), eq(responses.status, "completed")));

  const byRef = new Map<string, AnswerValue[]>();
  for (const r of rows) {
    const list = byRef.get(r.fieldRef) ?? [];
    list.push(r.value);
    byRef.set(r.fieldRef, list);
  }

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`cast(count(*) as int)` })
    .from(responses)
    .where(and(eq(responses.formId, formId), eq(responses.status, "completed")));

  const summaryFields: SummaryFieldDto[] = fields
    .filter((f) => FIELD_REGISTRY[f.type].collectsAnswer)
    .map((f) => {
      const values = byRef.get(f.ref) ?? [];
      return {
        fieldRef: f.ref,
        title: f.title || FIELD_REGISTRY[f.type].label,
        type: f.type,
        answered: values.length,
        data: summarizeField(f.type, f.properties, values),
      };
    });

  return { totalCompleted: total, fields: summaryFields };
}

/* ------------------------------- Responses ------------------------------- */

interface Cursor {
  createdAt: string;
  id: string;
}

function encodeCursor(row: ResponseRow): string {
  return Buffer.from(`${row.createdAt.toISOString()}|${row.id}`).toString("base64url");
}

function decodeCursor(raw: string): Cursor | null {
  try {
    const [createdAt, id] = Buffer.from(raw, "base64url").toString().split("|");
    if (!createdAt || !id) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

function statusFilter(status: ResponsesQuery["status"]) {
  if (status === "completed") return eq(responses.status, "completed");
  if (status === "partial") return eq(responses.status, "partial");
  return undefined;
}

function rangeFilters(query: ResponsesQuery) {
  const list = [] as ReturnType<typeof gte>[];
  if (query.from) list.push(gte(responses.startedAt, new Date(query.from)));
  if (query.to) list.push(lte(responses.startedAt, new Date(query.to)));
  return list;
}

/** Load answers for a set of responses, grouped by responseId → ref → value. */
async function answersFor(responseIds: string[]): Promise<Map<string, Record<string, AnswerValue>>> {
  const map = new Map<string, Record<string, AnswerValue>>();
  if (responseIds.length === 0) return map;
  const rows = await db
    .select({
      responseId: answersTable.responseId,
      fieldRef: answersTable.fieldRef,
      value: answersTable.value,
    })
    .from(answersTable)
    .where(inArray(answersTable.responseId, responseIds));
  for (const r of rows) {
    const entry = map.get(r.responseId) ?? {};
    entry[r.fieldRef] = r.value;
    map.set(r.responseId, entry);
  }
  return map;
}

function toResponseRow(r: ResponseRow, answers: Record<string, AnswerValue>): ResponseRowDto {
  return {
    id: r.id,
    status: r.status,
    startedAt: r.startedAt.toISOString(),
    submittedAt: r.submittedAt?.toISOString() ?? null,
    durationSeconds: r.durationSeconds,
    answers,
    hiddenFieldValues: r.hiddenFieldValues,
    variableValues: r.variableValues,
    metadata: r.metadata,
  };
}

export async function listResponses(
  userId: string,
  formId: string,
  query: ResponsesQuery,
): Promise<ResponsesPageDto> {
  await getFormForUser(userId, formId);
  return listResponsesCore(formId, query);
}

/** Cursor-paginated responses for a form. Authorization is the caller's job. */
export async function listResponsesCore(
  formId: string,
  query: ResponsesQuery,
): Promise<ResponsesPageDto> {
  const filters = [eq(responses.formId, formId), statusFilter(query.status), ...rangeFilters(query)].filter(
    Boolean,
  ) as Parameters<typeof and>;

  const [{ total } = { total: 0 }] = await db
    .select({ total: sql<number>`cast(count(*) as int)` })
    .from(responses)
    .where(and(...filters));

  // Keyset pagination on (createdAt, id) desc — stable under inserts.
  const cursor = query.cursor ? decodeCursor(query.cursor) : null;
  const pageFilters = [...filters];
  if (cursor) {
    pageFilters.push(
      sql`(${responses.createdAt}, ${responses.id}) < (${cursor.createdAt}, ${cursor.id})`,
    );
  }

  const rows = await db
    .select()
    .from(responses)
    .where(and(...pageFilters))
    .orderBy(desc(responses.createdAt), desc(responses.id))
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const answers = await answersFor(page.map((r) => r.id));

  return {
    rows: page.map((r) => toResponseRow(r, answers.get(r.id) ?? {})),
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]!) : null,
    total,
  };
}

export async function getResponseDetail(
  userId: string,
  formId: string,
  responseId: string,
): Promise<ResponseRowDto> {
  await getFormForUser(userId, formId);
  const row = await db.query.responses.findFirst({
    where: and(eq(responses.id, responseId), eq(responses.formId, formId)),
  });
  if (!row) throw notFound("Response not found.");
  const answers = await answersFor([responseId]);
  return toResponseRow(row, answers.get(responseId) ?? {});
}

export async function deleteResponse(
  userId: string,
  formId: string,
  responseId: string,
): Promise<void> {
  await getFormForUser(userId, formId);
  await db
    .delete(responses)
    .where(and(eq(responses.id, responseId), eq(responses.formId, formId)));
}

/* --------------------------------- CSV ---------------------------------- */

/**
 * Stream completed responses as CSV lines (spec §4.7 server-streamed export).
 * Columns: response metadata, one per question, then variables and hidden
 * fields. Paged so a large export never buffers the whole table in memory.
 */
export async function* streamResponsesCsv(
  userId: string,
  formId: string,
): AsyncGenerator<string> {
  await getFormForUser(userId, formId);
  const fields = (await orderedFields(formId)).filter(
    (f) => FIELD_REGISTRY[f.type].collectsAnswer,
  );
  const variables = await db
    .select()
    .from(formVariables)
    .where(eq(formVariables.formId, formId))
    .orderBy(asc(formVariables.name));
  const hidden = await db
    .select()
    .from(hiddenFieldsTable)
    .where(eq(hiddenFieldsTable.formId, formId));

  const header = [
    "Response ID",
    "Submitted at",
    "Duration (s)",
    ...fields.map((f) => f.title || FIELD_REGISTRY[f.type].label),
    ...variables.map((v) => `var:${v.name}`),
    ...hidden.map((h) => `hidden:${h.name}`),
  ];
  yield `${header.map(csvCell).join(",")}\n`;

  const PAGE = 500;
  let cursor: { createdAt: string; id: string } | null = null;

  for (;;) {
    const pageFilters = [eq(responses.formId, formId), eq(responses.status, "completed")] as Parameters<
      typeof and
    >;
    if (cursor) {
      pageFilters.push(
        sql`(${responses.createdAt}, ${responses.id}) < (${cursor.createdAt}, ${cursor.id})`,
      );
    }
    const page: ResponseRow[] = await db
      .select()
      .from(responses)
      .where(and(...pageFilters))
      .orderBy(desc(responses.createdAt), desc(responses.id))
      .limit(PAGE);
    if (page.length === 0) break;

    const answers = await answersFor(page.map((r) => r.id));
    for (const r of page) {
      const a = answers.get(r.id) ?? {};
      const cells = [
        r.id,
        r.submittedAt?.toISOString() ?? "",
        r.durationSeconds != null ? String(r.durationSeconds) : "",
        ...fields.map((f) => answerToText(a[f.ref])),
        ...variables.map((v) => String(r.variableValues[v.name] ?? "")),
        ...hidden.map((h) => r.hiddenFieldValues[h.name] ?? ""),
      ];
      yield `${cells.map(csvCell).join(",")}\n`;
    }

    if (page.length < PAGE) break;
    const last = page[page.length - 1]!;
    cursor = { createdAt: last.createdAt.toISOString(), id: last.id };
  }
}
