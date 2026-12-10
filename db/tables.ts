/**
 * The shop's tables, declared for `pikku db`.
 *
 * This file is the only schema the app owns. `pikku db generate` turns it into
 * SQL under db/sqlite/ (alongside the tables Better Auth and the Pikku runtime
 * declare), and `pikku db migrate` applies that SQL. The migrations are build
 * output, not source: they are not checked in.
 *
 * A basket becomes an order when it is paid for. They are separate tables
 * because a basket is mutable and disposable and an order is neither: once
 * money has changed hands the row stops changing, and a correction becomes a
 * new fact rather than an edit.
 */
import { defineTables } from '@pikku/core/db'

export const tables = defineTables({
  // @snippet start db-tables-app
  category: {
    columns: {
      categoryId: { type: 'key', primaryKey: true },
      name: { type: 'text', required: true },
      slug: { type: 'text', required: true, unique: true },
      description: { type: 'text' },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
    },
  },

  item: {
    columns: {
      itemId: { type: 'key', primaryKey: true },
      categoryId: { references: 'category.categoryId', required: true },
      name: { type: 'text', required: true },
      slug: { type: 'text', required: true, unique: true },
      description: { type: 'text' },
      priceCents: { type: 'integer', required: true },
      // Decremented when the order is placed, not when it ships: two shoppers
      // buying the last item and one finding out days later is a worse failure
      // than briefly over-reserving.
      stock: { type: 'integer', required: true, default: 0 },
      imageUrl: { type: 'text' },
      // Withdrawn items stay in the table: an order line references them, and
      // deleting the row would make old orders unreadable.
      isActive: { type: 'integer', required: true, default: 1 },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
      updatedAt: { type: 'timestamp', required: true, default: { now: true } },
    },
    indexes: [{ columns: ['categoryId'], name: 'item_category_idx' }],
  },

  basket: {
    columns: {
      basketId: { type: 'key', primaryKey: true },
      // One of these is set. A basket exists before anyone signs in, so an
      // anonymous shopper gets a session-keyed basket that is claimed at sign-in.
      userId: { type: 'text' },
      sessionId: { type: 'text' },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
      updatedAt: { type: 'timestamp', required: true, default: { now: true } },
    },
    indexes: [
      {
        columns: ['userId'],
        unique: true,
        where: {
          sqlite: 'user_id IS NOT NULL',
          postgres: 'user_id IS NOT NULL',
        },
        name: 'basket_user_idx',
      },
    ],
  },

  basketItem: {
    columns: {
      basketItemId: { type: 'key', primaryKey: true },
      basketId: { references: 'basket.basketId', required: true },
      itemId: { references: 'item.itemId', required: true },
      quantity: { type: 'integer', required: true, default: 1 },
    },
    unique: [{ columns: ['basketId', 'itemId'], name: 'basket_item_unique' }],
  },

  // @snippet start db-order-table
  order: {
    columns: {
      orderId: { type: 'key', primaryKey: true },
      userId: { type: 'text', required: true },
      status: {
        type: 'text',
        required: true,
        enum: ['pending', 'paid', 'payment_failed', 'shipped', 'cancelled', 'refunded'],
        default: 'pending',
      },
      totalCents: { type: 'integer', required: true },
      shippingAddress: {
        type: 'text',
        security: 'pii',
        description: 'Where the parcel goes',
      },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
      updatedAt: { type: 'timestamp', required: true, default: { now: true } },
      // A shopper's photo of an item that arrived damaged. The columns hold the
      // storage key, never a URL: a read URL is signed and expires, so it is
      // minted per request from the key.
      damagePhotoKey: { type: 'text' },
      damagePhotoType: { type: 'text' },
    },
    indexes: [
      { columns: ['userId', 'createdAt'], name: 'order_user_idx' },
      { columns: ['status'], name: 'order_status_idx' },
    ],
  },
  // @snippet end db-order-table

  orderItem: {
    columns: {
      orderItemId: { type: 'key', primaryKey: true },
      orderId: { references: 'order.orderId', required: true },
      itemId: { references: 'item.itemId', required: true },
      quantity: { type: 'integer', required: true },
      // Price at the time of ordering. Reading it back off `item` would rewrite
      // history every time somebody changes a price.
      unitPriceCents: { type: 'integer', required: true },
    },
    indexes: [{ columns: ['orderId'], name: 'order_item_order_idx' }],
  },

  // @snippet start paymentTable
  payment: {
    columns: {
      paymentId: { type: 'key', primaryKey: true },
      orderId: { references: 'order.orderId', required: true },
      amountCents: { type: 'integer', required: true },
      // 'succeeded' | 'failed'
      status: { type: 'text', required: true },
      provider: { type: 'text' },
      providerRef: { type: 'text' },
      reason: { type: 'text' },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
    },
  },
  // @snippet end paymentTable

  auditLog: {
    columns: {
      auditId: { type: 'key', primaryKey: true },
      entityType: { type: 'text', required: true },
      entityId: { type: 'text', required: true },
      action: { type: 'text', required: true },
      actorId: { type: 'text' },
      payload: { type: 'text' },
      createdAt: { type: 'timestamp', required: true, default: { now: true } },
    },
    indexes: [{ columns: ['entityType', 'entityId'], name: 'audit_entity_idx' }],
  },
  // @snippet end db-tables-app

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

  // `session` is Better Auth's table: it writes the SQL, so this declaration
  // generates none and only adds what a column means.
  // @snippet start db-declare-only
  session: {
    declareOnly: true,
    columns: {
      userAgent: {
        security: 'pii',
        description: 'The browser the session was created from',
      },
    },
  },
  // @snippet end db-declare-only
})
