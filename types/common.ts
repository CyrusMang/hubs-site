export type FormResponse = {
  success?: boolean,
  message?: string,
  errors?: {path: string, message: string}[]
};