import { Meteor } from "meteor/meteor";
import { ExpensesCollection } from "./expenses";
import {check, Match} from "meteor/check"

Meteor.publish('expenses', function(startDate: Date, endDate: Date) {
    check(startDate, Date);
    check(endDate, Date);
    check(startDate, 
        Match.Where((d: Date) => !Number.isNaN(d.getTime()))
    );
    check(endDate, 
        Match.Where((d: Date) => !Number.isNaN(d.getTime()) && d.getTime() >= startDate.getTime())
    );
    if (!this.userId) {
        return this.ready()
    }
    return ExpensesCollection.find(
        {
        userId: this.userId,
        deletedAt: null,
        occurredAt: { $gte: startDate, $lte: endDate },
        },
        {
            sort: { occurredAt: -1, createdAt: -1}
        }
);
});

