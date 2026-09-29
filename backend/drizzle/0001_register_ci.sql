CREATE UNIQUE INDEX "uq_users_username_ci" ON "users" USING btree (lower("username"));--> statement-breakpoint
CREATE UNIQUE INDEX "uq_users_email_ci" ON "users" USING btree (lower("email"));