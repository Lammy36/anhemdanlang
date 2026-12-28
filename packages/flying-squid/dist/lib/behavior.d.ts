export type CustomEventEmitter = {
    listeners(event: string): Function[];
    emit(event: string, ...args: any[]): boolean;
};
export type CancelFunction = (defaultCancel?: boolean, hidden?: boolean) => void;
export type BehaviorFunction<T = any, R = any> = (data: T) => R | Promise<R>;
export type BehaviorInputMap = {
    [eventName: string]: {
        _input: Record<string, any>;
    };
};
export type MaybePromise<T> = T | Promise<T>;
export type BehaviorEventMap<M extends BehaviorInputMap> = {
    [K in keyof M]: (data: M[K]['_input'], cancelled: boolean, cancelCount: number) => MaybePromise<void>;
} & {
    [K in keyof M as `${K & string}_cancel`]: (data: M[K]['_input'], cancel: CancelFunction) => MaybePromise<void>;
} & {
    [K in keyof M as `${K & string}_done`]: (data: M[K]['_input'], resp: any, cancelled: boolean) => MaybePromise<void>;
};
export type BehaviorCallFunction<M extends BehaviorInputMap> = <E extends keyof M, D = M[E]['_input'], DF extends D = D, R = void>(eventName: E, data: D, func?: BehaviorFunction<DF, R>, cancelFunc?: BehaviorFunction<DF, R>) => Promise<BehaviorResult<R>>;
type BehaviorResult<R> = {
    data: R extends void ? void : R;
    cancelled: boolean;
};
declare const _default: (obj: CustomEventEmitter) => <D = any, DF extends D = D, R = void>(eventName: string, data: D, func?: BehaviorFunction<DF>, cancelFunc?: BehaviorFunction<DF>) => Promise<BehaviorResult<R>>;
export default _default;
