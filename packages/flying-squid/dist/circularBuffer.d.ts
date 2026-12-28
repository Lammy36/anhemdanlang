export default class CircularBuffer {
    constructor(size: any);
    size: any;
    buffer: any[];
    index: number;
    length: number;
    add(element: any): void;
    getLastElements(n?: any): any[];
}
