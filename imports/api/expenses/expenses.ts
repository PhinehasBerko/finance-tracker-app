import { Mongo } from "meteor/mongo";
import SimpleSchema from "simpl-schema";
import { MeteorIdRegEx } from "../income/Incomes";

// This package is required for schema validation to work with Mongo.Collection
import "meteor/aldeed:collection2/dynamic"; 

export interface ExpensesDoc {
    _id?: string;
    userId: string;
    receiptId: string;
    shoppingListItemId?: string;
    idempotencyKey?: string;
    itemName: string;
    quantity: number;
    totalPrice?: number;
    unitPrice: number;
    category: string;
    occurredAt: Date;
    updatedAt: Date;
    createdAt: Date;
    deletedAt: Date | null;
}

export const ExpensesCollection = new Mongo.Collection<ExpensesDoc>("expenses");

export const expensesSchema = new SimpleSchema({
    userId: {
        type: String,
        regEx: MeteorIdRegEx,
    },
    receiptId: {
        type: String,
        regEx: MeteorIdRegEx,
    },
    shoppingListItemId: {
        type: String,
        regEx: MeteorIdRegEx,
        optional: true
    },
    idempotencyKey: {
        type: String,
        optional: true
    },
    itemName: {
        type: String,
        min:1,
        max: 160,
    },
    unitPrice: {
        type: Number,
        min: 0.01,
    },
    quantity: {
        type: SimpleSchema.Integer,
        min: 1,
        defaultValue: 1
    },
    category: {
        type: String,
        optional: true,
    },
    occurredAt: {
        type: Date,
    },
    createdAt: {
  type: Date,
  autoValue() {
    if (this.isInsert) return new Date();
    if (this.isUpsert) return { $setOnInsert: new Date() };
    this.unset();
  },
},
updatedAt: {
  type: Date,
  autoValue() {
    if (this.isInsert || this.isUpdate) return new Date();
    if (this.isUpsert) return new Date();
    this.unset();
  },
},
deletedAt: {
    type: Date,
    optional: true,
    defaultValue: null,
  },

})

let collection2Initialized = false;

export async function initExpensesSchema(): Promise<void> {
  if (collection2Initialized) return;
  await Collection2.load();
  ExpensesCollection.attachSchema(expensesSchema);
  collection2Initialized = true;
}