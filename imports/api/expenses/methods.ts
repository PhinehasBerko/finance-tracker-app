import { Meteor } from "meteor/meteor";
import { MongoInternals } from "meteor/mongo";
import { DDPRateLimiter } from "meteor/ddp-rate-limiter";
import { ExpensesCollection } from "./expenses";
import { ValidatedMethod } from "meteor/mdg:validated-method";
import { expensesSchema } from "./expenses";
import SimpleSchema from "simpl-schema";
import { Random } from "meteor/random";
import { roundCurrency, totalAmount } from "/imports/lib/money";

export interface ExpenseInputItem {
    shoppingListItemId?: string;
    itemName: string;
    quantity: number;
    unitPrice: number;
    category: string;
    occurredAt?: Date;
}

export interface InsertExpenseInput {
    idempotencyKey: string;
    items: ExpenseInputItem[];
}

export interface UpdateExpenseChanges {
  itemName?: string;
  quantity?: number;
  unitPrice?: number;
  category?: string;
  occurredAt?: Date;
}

export interface UpdateExpenseInput {
  expenseId: string;
  expectedUpdatedAt: Date;
  changes: UpdateExpenseChanges;
}

export interface RemoveExpenseInput {
  expenseId: string;
}

const baseItemSchema = expensesSchema.omit(
  'userId',
  'receiptId',
  'totalPrice',
  'createdAt',
  'updatedAt',
  'deletedAt',
  'idempotencyKey',
).extend({
  occurredAt: {
    type: Date,
    optional: true,
  },
});

const insertSchema  = new SimpleSchema({
        idempotencyKey: { type: String, min : 4, max: 128 },
        items: { type: Array, minCount: 1 },
        'items.$' : { type: baseItemSchema }
});

const updatableFieldsSchema = new SimpleSchema({
  itemName: { type: String, min: 1, max: 160, optional: true },
  quantity: { type: SimpleSchema.Integer, min: 1, optional: true },
  unitPrice: { type: Number, min: 0.01, optional: true },
  category: { type: String, min: 1, max: 80, optional: true },
  occurredAt: { type: Date, optional: true },
});

const updateSchema = new SimpleSchema({
  expenseId: { type: String, min: 1 },
  expectedUpdatedAt: { type: Date },
  changes: { type: updatableFieldsSchema },
});

const removeSchema = new SimpleSchema({
  expenseId: { type: String, min: 1 },
});

export const InsertExpenses = new ValidatedMethod({
    name: 'expenses.insert',
    validate: insertSchema.validator(),

    async run({ idempotencyKey, items }: InsertExpenseInput) {
        
        if (!this.userId) throw new Meteor.Error('not-authorized', 'You must be logged in to enter expenses.');
        
        const existing = await ExpensesCollection.findOneAsync({
            userId: this.userId, 
            idempotencyKey,
            deletedAt: null,
        });

        if (existing) {
            return { success: true, receiptId: existing.receiptId, replayed: true };
        }

        const receiptId = Random.id();
        const now = new Date();

        const docs = items.map((item: any) => {
            const unitPrice = roundCurrency(item.unitPrice);
            const quantity = item.quantity;
            const totalPrice = totalAmount(unitPrice, quantity);

            return {
                _id: Random.id(),
                userId: this.userId as string,
                receiptId,
                shoppingListItemId: item.shoppingListItemId ?? null,
                idempotencyKey,
                itemName: item.itemName.trim(),
                quantity,
                unitPrice,
                totalPrice,
                category: item.category.trim(),
                occurredAt: item.occurredAt ?? now,
                createdAt: now,
                updatedAt: now,
                deletedAt: null,
            }
        });

        if (Meteor.isServer){

            const client = MongoInternals.defaultRemoteCollectionDriver().mongo.client;
            const session = client.startSession();
            try {
                await session.withTransaction( async () => {
                    const rawCollection = ExpensesCollection.rawCollection();
                    await rawCollection.insertMany(docs, { session } as any);
                })
            } finally {
                await session.endSession();
            }
        } else {
            for (const doc of docs) {
                await ExpensesCollection.insertAsync(doc);
            }
        }
        
        return { success: true, receiptId, replayed: false }
    }
});

export const updateExpense = new ValidatedMethod({
  name: 'expenses.update',
  validate: updateSchema.validator(),

  async run({ expenseId, expectedUpdatedAt, changes }: UpdateExpenseInput) {
    if (!this.userId) {
      throw new Meteor.Error('not-authorized', 'You must be logged in to update expenses.');
    }

    const expense = await ExpensesCollection.findOneAsync({
      _id: expenseId,
      userId: this.userId,
      deletedAt: null,
    });

    if (!expense) {
      throw new Meteor.Error('not-found', 'Expense not found or already removed.');
    }

    if (expense.updatedAt.getTime() !== expectedUpdatedAt.getTime()) {
      throw new Meteor.Error(
        'conflict',
        'This expense was modified elsewhere. Refresh and try again.'
      );
    }

    const nextUnitPrice =
      changes.unitPrice !== undefined ? roundCurrency(changes.unitPrice) : expense.unitPrice;
    const nextQuantity = changes.quantity ?? expense.quantity;
    const nextTotalPrice = totalAmount(nextUnitPrice, nextQuantity);

    const normalizedChanges: Record<string, unknown> = {
      ...changes,
      ...(changes.itemName !== undefined ? { itemName: changes.itemName.trim() } : {}),
      ...(changes.category !== undefined ? { category: changes.category.trim() } : {}),
      unitPrice: nextUnitPrice,
      totalPrice: nextTotalPrice,
      updatedAt: new Date(),
    };

    const updatedCount = await ExpensesCollection.updateAsync(
      { _id: expenseId, userId: this.userId, deletedAt: null },
      { $set: normalizedChanges }
    );

    if (updatedCount === 0) {
      throw new Meteor.Error('not-found', 'Expense record could not be updated.');
    }

    return { success: true };
  },
});

export const removeExpenses = new ValidatedMethod({
    name: "expenses.remove",
    validate: removeSchema.validator(),

   async run({expenseId}: RemoveExpenseInput) {

    if (!this.userId) throw new Meteor.Error("not-authorized", "You must be logged in to remove expenses.");

    const expense = await ExpensesCollection.findOneAsync({ _id: expenseId, userId: this.userId});

    if (!expense) {
        throw new Meteor.Error("not-found", "This record is not available");
    }

    if(expense.deletedAt) {
        return { success: true, alreadyRemoved: true };
    }
    const now = new Date();
    await ExpensesCollection.updateAsync(
        {_id: expenseId, userId: this.userId},
        { $set: { deletedAt: now, updatedAt: now }}
    );
    return { success: true, alreadyRemoved: false };
   }
});
 
if (Meteor.isServer) {  
    DDPRateLimiter.addRule(
        { type: 'method', name: 'expenses.insert', userId: () => true },
        10,
        10_000
    )
}
if (Meteor.isServer) {
    DDPRateLimiter.addRule(
      { type: "method", name: "expenses.update", userId: () => true },
      15,
      10_000
    );
}
if (Meteor.isServer) {
    DDPRateLimiter.addRule(
      { type: "method", name: "expenses.remove", userId: () => true },
      15,
      10_000
    );
}