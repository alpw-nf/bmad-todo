export interface Todo {
  id: string;
  description: string;
  completed: boolean;
  createdAt: string;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}
