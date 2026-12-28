export default UserError;
declare class UserError extends ExtendableError {
    userError: number;
}
declare class ExtendableError extends Error {
    constructor(message: any);
    message: any;
}
