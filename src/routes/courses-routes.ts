import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { db } from "../../src/database/client.ts";
import { courses, enrollments } from "../../src/database/schema.ts";
import z from "zod";
import { and, asc, count, eq, ilike, SQL } from 'drizzle-orm';

const coursesRoutes: FastifyPluginAsyncZod = async (app) => {

    // GET /courses
    app.get('/courses', {
        schema: {
            tags: ['Courses'],
            summary: 'List all courses',
            description: 'Retrieve a list of all courses with their titles and descriptions',
            querystring: z.object({
                search: z.string().min(2).max(100).optional(),
                orderBy: z.enum(['id','title']).optional().default('id'),
                page: z.coerce.number().optional().default(1),
            }),
            response: {
                200: z.object({
                    courses: z.array(z.object({
                        id: z.uuid(),
                        title: z.string(),
                        description: z.string(),
                        enrollments: z.number().describe('Total number of enrollments for the course'),
                    })),
                    total: z.number().describe('Total number of courses'),
                }),
            }
        }
    }, async (request, reply) => {

        const {search, orderBy, page} = request.query;

        const conditions: SQL[] = [];

        if(search){
            conditions.push(ilike(courses.title, `%${search}%`));
        }

        const [result, total] = await Promise.all([
            db
            .select({
                id: courses.id,
                title: courses.title,
                description: courses.description,
                enrollments: count(enrollments.id)
            })
            .from(courses)
            .leftJoin(enrollments, eq(enrollments.courseId, courses.id))
            .orderBy(asc(courses[orderBy]))
            .offset((page - 1) * 10)
            .limit(10)
            .where(and(...conditions))
            .groupBy(courses.id),

            db.$count(courses, and(...conditions))
        ]);

        const coursesList = result.map(course => ({
            ...course,
            description: course.description ?? ""
        }));
        return reply.send({ courses: coursesList, total });
    });

    // POST /courses
    app.post('/courses', {
        schema: {
            tags: ['Courses'],
            summary: 'Create a new course',
            description: 'Create a new course with title and description',
            body: z.object({
                title: z.string().min(5, 'Título deve ter pelo menos 5 caracteres'),
                description: z.string().min(5, 'Descrição deve ter pelo menos 5 caracteres'),
            }),
            response: {
                201: z.object({ courseId: z.uuid() }).describe('ID do curso criado'),
            }
        }
    }, async (request, reply) => {
        // @ts-ignore
        const courseTitle = request.body.title;
        // @ts-ignore
        const courseDescription = request.body.description;
        const result = await db
            .insert(courses)
            .values({ title: courseTitle, description: courseDescription })
            .returning();
        return reply.status(201).send({ courseId: result[0].id });
    });

    // GET /courses/:id
    app.get('/courses/:id', {
        schema: {
            tags: ['Courses'],
            summary: 'Get a course by ID',
            description: 'Retrieve a specific course by its ID',
            params: z.object({
                id: z.string().uuid('ID do curso deve ser um UUID válido'),
            }),
            response: {
                200: z.object({
                    course: z.object({
                        id: z.uuid(),
                        title: z.string(),
                        description: z.string(),
                    }),
                }),
                404: z.object({
                    message: z.string(),
                }).describe('Curso não encontrado'),
            }
        }
    }, async (request, reply) => {
        // @ts-ignore
        const courseId = request.params.id;
        const result = await db
            .select({
                id: courses.id,
                title: courses.title,
                description: courses.description,
            })
            .from(courses)
            .where(eq(courses.id, courseId));
        if (result.length > 0) {
            const course = {
                ...result[0],
                description: result[0].description ?? ""
            };
            return reply.send({ course });
        }
        return reply.status(404).send({ message: 'Curso não encontrado' });
    });

    // PATCH /courses/:id
    app.patch('/courses/:id', {
        schema: {
            tags: ['Courses'],
            summary: 'Update a course title',
            description: 'Update the title of an existing course by its ID',
            body: z.object({
                title: z.string().min(5, 'Título deve ter pelo menos 5 caracteres'),
            }),
            params: z.object({
                id: z.string().uuid('ID do curso deve ser um UUID válido'),
            }),
            response: {
                200: z.object({
                    course: z.object({
                        id: z.uuid(),
                        title: z.string(),
                    }),
                }),
                404: z.object({
                    message: z.string(),
                }).describe('Curso não encontrado'),
            }
        }
    }, async (request, reply) => {
        // @ts-ignore
        const courseId = request.params.id;
        // @ts-ignore
        const courseTitle = request.body.title;
        const result = await db
            .select({
                id: courses.id,
                title: courses.title,
            })
            .from(courses)
            .where(eq(courses.id, courseId));
        if (result.length > 0) {
            const updatedCourse = await db
                .update(courses)
                .set({ title: courseTitle })
                .where(eq(courses.id, courseId))
                .returning();
            return reply.send({ course: updatedCourse[0] });
        }
        return reply.status(404).send({ message: 'Curso não encontrado' });
    });

    // DELETE /courses/:id
    app.delete('/courses/:id', {
        schema: {
            tags: ['Courses'],
            summary: 'Delete a course',
            description: 'Delete a specific course by its ID',
            params: z.object({
                id: z.string().uuid('ID do curso deve ser um UUID válido'),
            }),
            response: {
                204: z.object({}).describe('Curso deletado com sucesso'),
                404: z.object({
                    message: z.string(),
                }).describe('Curso não encontrado'),
            }
        }
    }, async (request, reply) => {
        // @ts-ignore
        const courseId = request.params.id;
        const result = await db
            .select({
                id: courses.id,
                title: courses.title,
            })
            .from(courses)
            .where(eq(courses.id, courseId));
        if (result.length > 0) {
            await db
                .delete(courses)
                .where(eq(courses.id, courseId));
            return reply.status(204).send();
        }
        return reply.status(404).send({ message: 'Curso não encontrado' });
    });
};

export default coursesRoutes;