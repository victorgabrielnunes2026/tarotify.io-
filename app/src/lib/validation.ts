import { z } from "zod";
const chosenTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/);
const uuid = z.uuid();
const short = z.string().trim().min(2).max(160);
const timestamp = z.iso.datetime({ offset: true });
export const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("order"),
    start: chosenTime,
    service: uuid,
    name: short,
    contact: short,
    questions: z.array(z.string().trim().min(1).max(2000)).max(20),
    context: z.string().max(6000),
    key: uuid,
    accepted: z.literal(true),
    emergency: z.boolean().default(false),
  }),
  z.strictObject({
    action: z.literal("cart"),
    name: short.max(120),
    contact: short.min(3),
    items: z
      .array(
        z.strictObject({
          service: uuid,
          start: chosenTime,
          questions: z.array(z.string().trim().min(1).max(2000)).max(20),
          context: z.string().max(6000),
        }),
      )
      .min(2)
      .max(8),
    key: uuid,
    accepted: z.literal(true),
  }),
  z.strictObject({
    action: z.literal("request_change"),
    order: uuid,
    start: chosenTime,
  }),
  z.strictObject({
    action: z.literal("confirm_request"),
    order: uuid,
    start: timestamp,
  }),
  z.object({ action: z.literal("receipt"), order: uuid }),
  z.object({ action: z.literal("customer_link"), order: uuid }),
  z.object({
    action: z.literal("slots"),
    order: uuid,
    token: z.string().regex(/^[a-f0-9]{64}$/),
    month: z.string().regex(/^\d{4}-\d{2}-01$/),
  }),
  z.object({
    action: z.literal("book"),
    order: uuid,
    token: z.string().regex(/^[a-f0-9]{64}$/),
    start: timestamp,
  }),
  z.object({
    action: z.literal("review"),
    order: uuid,
    approve: z.boolean(),
    reference: z.string().max(150),
    note: z.string().max(2000),
  }),
  z.object({ action: z.literal("link"), order: uuid }),
  z.object({ action: z.literal("reschedule"), order: uuid, start: timestamp }),
  z.object({
    action: z.literal("cancel"),
    order: uuid,
    note: z.string().trim().min(5).max(200),
  }),
  z.object({ action: z.literal("complete"), order: uuid }),
  z.object({
    action: z.literal("service"),
    id: uuid.nullable(),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(100),
    name: short,
    description: z.string().min(10).max(3000),
    price: z.number().int().min(100).max(1000000),
    duration: z.number().int().min(5).max(480),
    questions: z.number().int().min(0).max(20),
    active: z.boolean(),
    pix: z.string().max(1024),
    beneficiary: z.string().max(120),
  }),
  z.object({
    action: z.literal("availability"),
    id: uuid.nullable(),
    weekday: z.number().int().min(0).max(6),
    start: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    end: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("settings"),
    buffer: z.number().int().min(0).max(120),
    step: z.number().int().min(5).max(60),
    lead: z.number().int().min(1).max(720),
    horizon: z.number().int().min(1).max(180),
    reschedule: z.number().int().min(1).max(720),
    max: z.number().int().min(0).max(20),
  }),
  z.object({
    action: z.literal("block"),
    start: timestamp,
    end: timestamp,
    reason: short,
  }),
  z.object({ action: z.literal("unblock"), id: uuid }),
  z.object({
    action: z.literal("privacy"),
    kind: z.enum(["access", "correction", "deletion", "support"]),
    message: z.string().trim().min(5).max(2000),
  }),
  z.object({ action: z.literal("resolve"), id: uuid }),
]);
