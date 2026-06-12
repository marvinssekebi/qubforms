CREATE TABLE "response_field_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"response_id" uuid NOT NULL,
	"field_ref" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "response_field_views_response_field_unique" UNIQUE("response_id","field_ref")
);
--> statement-breakpoint
ALTER TABLE "response_field_views" ADD CONSTRAINT "response_field_views_response_id_responses_id_fk" FOREIGN KEY ("response_id") REFERENCES "public"."responses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "response_field_views_response_idx" ON "response_field_views" USING btree ("response_id");