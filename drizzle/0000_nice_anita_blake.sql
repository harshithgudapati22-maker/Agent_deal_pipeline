CREATE TABLE "agents" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"label" text
);
--> statement-breakpoint
CREATE TABLE "app_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deal_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"deal_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"type" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"from_stage" text,
	"to_stage" text,
	"body" text,
	"reason" text,
	"field" text,
	"old_value" text,
	"new_value" text,
	"due_date" date
);
--> statement-breakpoint
CREATE TABLE "deals" (
	"id" text PRIMARY KEY NOT NULL,
	"property_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"seller_name" text NOT NULL,
	"seller_phone" text,
	"seller_email" text,
	"lead_source" text,
	"stage" text NOT NULL,
	"stage_entered_at" timestamp with time zone NOT NULL,
	"offer_price" integer,
	"contract_price" integer,
	"expected_close_date" date,
	"next_step_text" text,
	"next_step_due" date,
	"next_step_assigned_by" text,
	"on_hold" boolean DEFAULT false NOT NULL,
	"hold_reason" text,
	"hold_resume" date,
	"snooze_until" date,
	"snooze_reason" text,
	"flag_note" text,
	"flag_at" timestamp with time zone,
	"flag_acknowledged_at" timestamp with time zone,
	"dead_reason" text,
	"reopened_from_deal_id" text,
	"agent_assigned_at" timestamp with time zone NOT NULL,
	"agent_last_viewed_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eod_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"agent_id" text NOT NULL,
	"work_date" date NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "eod_notes_agent_day" UNIQUE("agent_id","work_date")
);
--> statement-breakpoint
CREATE TABLE "properties" (
	"id" text PRIMARY KEY NOT NULL,
	"address" text NOT NULL,
	"city" text NOT NULL,
	"state" text NOT NULL,
	"zip" text NOT NULL,
	"property_type" text NOT NULL,
	"beds" integer,
	"baths" numeric,
	"sqft" integer,
	"year_built" integer,
	"lot_sqft" integer,
	"list_price" integer,
	"arv_estimate" integer,
	"repair_estimate" integer,
	"rent_estimate_monthly" integer,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deal_events" ADD CONSTRAINT "deal_events_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deal_events" ADD CONSTRAINT "deal_events_actor_id_agents_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deals" ADD CONSTRAINT "deals_created_by_agents_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eod_notes" ADD CONSTRAINT "eod_notes_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;