"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = (obj) => {
    const handleError = (err, eventName, canContinue) => {
        // Log the error but don't crash
        if (err.name === 'UserError') {
            obj.emit('error', err, 'behavior');
        }
        else {
            const error = new Error(`Error in ${eventName} handler: ${err.message}`);
            error.stack = err.stack;
            if (canContinue) {
                obj.emit('error', error, 'behavior');
            }
            else {
                throw error;
            }
        }
    };
    const behavior = async (eventName, data, func = () => { }, cancelFunc = () => { }) => {
        let hideEventCancel = false;
        let cancelled = false;
        let cancelCount = 0;
        let defaultCancel = true;
        const cancel = (dC = true, hidden = false) => {
            if (hidden)
                hideEventCancel = true;
            else {
                cancelled = true;
                cancelCount++;
            }
            defaultCancel = dC;
        };
        let resp;
        // Handle each event emission separately to allow pipeline to continue
        // PRE EVENT
        try {
            for (const listener of obj.listeners(eventName + '_cancel')) {
                await listener(data, cancel);
            }
        }
        catch (err) {
            handleError(err, eventName + '_cancel', false);
        }
        // MAIN EVENT
        try {
            for (const listener of obj.listeners(eventName)) {
                await listener(data, cancelled, cancelCount);
            }
        }
        catch (err) {
            handleError(err, eventName, false);
        }
        if (!hideEventCancel && !cancelled) {
            // NOT CANCELLED, DEFAULT BEHAVIOR
            try {
                resp = func(data);
                if (resp instanceof Promise) {
                    resp = await resp;
                }
                if (typeof resp === 'undefined')
                    resp = true;
            }
            catch (err) {
                handleError(err, `${eventName} function`, false);
                // resp = false
            }
        }
        else if (cancelFunc && defaultCancel) {
            // CANCELLED, DEFAULT BEHAVIOR
            try {
                resp = cancelFunc(data);
                if (resp instanceof Promise) {
                    resp = await resp;
                }
                if (typeof resp === 'undefined')
                    resp = false;
            }
            catch (err) {
                handleError(err, `${eventName} cancel function`, false);
                // resp = false
            }
        }
        // POST EVENT
        try {
            for (const listener of obj.listeners(eventName + '_done')) {
                await listener(data, resp, cancelled);
            }
        }
        catch (err) {
            handleError(err, eventName + '_done', true);
        }
        return {
            data: resp,
            cancelled
        };
    };
    return behavior;
};
