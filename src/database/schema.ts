import { create } from "domain";
import { desc } from "drizzle-orm";
import { uniqueIndex, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull().unique()
});

export const courses = pgTable("courses", {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull().unique(),
    description: text("description")
});

export const enrollments = pgTable('enrollments', {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id),
    courseId: uuid("course_id").notNull().references(() => courses.id),
    createdAt: timestamp({withTimezone: true}).notNull().defaultNow()
}, table => [
    uniqueIndex().on(table.userId, table.courseId)
]);