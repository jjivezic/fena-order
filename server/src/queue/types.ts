/**
 * Abstraction over the background job queue.
 *
 * Services depend on this interface instead of pg-boss directly so the HTTP
 * layer can be tested with an in-memory fake, and so the transport could be
 * swapped (BullMQ/SQS) without touching domain code.
 */
export interface JobQueue {
  /** Schedules the "expire this order" check at the order's expiry timestamp. */
  enqueueOrderExpiry(orderId: string, expiresAt: Date): Promise<void>;
  /** Queues a confirmation email for a notification row. */
  enqueueNotification(notificationId: string): Promise<void>;
}

export const QUEUE_NAMES = {
  ORDER_EXPIRE: 'order.expire',
  EMAIL_SEND: 'email.send',
  ORDER_SWEEP: 'order.sweep',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
