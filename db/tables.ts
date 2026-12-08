/**
 * The shop's tables, declared for `pikku db`.
 *
 * `restockAlert` is managed: `pikku db generate` writes its SQL. `order` was
 * created by a hand-written migration, so it is `declareOnly`: no SQL is
 * generated for it, and the declaration only adds what its columns mean.
 */
import { defineTables } from '@pikku/core/db'

export const tables = defineTables({
  // @snippet start db-tables
  restockAlert: {
    columns: {
      // @snippet start db-col-keys
      restockAlertId: { type: 'key', primaryKey: true },
      itemId: { references: 'item.itemId', required: true, onDelete: 'cascade' },
      // @snippet end db-col-keys
      // @snippet start db-col-email
      email: {
        type: 'text',
        required: true,
        security: 'pii',
        format: 'email',
        classification: 'fake:email',
      },
      // @snippet end db-col-email
      // @snippet start db-col-values
      quantity: { type: 'integer', required: true, default: 1, min: 1, max: 12 },
      status: {
        type: 'text',
        required: true,
        enum: ['waiting', 'sent'],
        default: 'waiting',
      },
      // @snippet end db-col-values
      // @snippet start db-col-secrets
      // optional, for a text message; stored only as ciphertext
      phone: {
        type: 'text',
        security: 'secret',
        form: 'wrapped',
        keyId: 'contact',
      },
      unsubscribeToken: { type: 'text', security: 'secret', form: 'hashed' },
      // @snippet end db-col-secrets
      // @snippet start db-col-times
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
      updatedAt: {
        type: 'timestamp',
        required: true,
        default: { now: true },
        onUpdate: { now: true },
        input: false,
      },
      notifiedAt: { type: 'timestamp', kind: 'date' },
      // @snippet end db-col-times
    },
    // @snippet start db-col-table
    unique: [['itemId', 'email']],
    indexes: [{ columns: ['status'] }],
    // @snippet end db-col-table
  },
  // @snippet end db-tables

  // @snippet start db-declare-only
  order: {
    declareOnly: true,
    columns: {
      shippingAddress: { security: 'pii', description: 'Where the parcel goes' },
    },
  },
  // @snippet end db-declare-only
})
