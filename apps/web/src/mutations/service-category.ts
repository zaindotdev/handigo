import { api } from "@/lib/api";
import { MutationResult, authHeaders, unwrap } from "./helper";

export interface ServiceCategory {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateServiceCategoryInput {
  name: string;
  description?: string;
}

export interface UpdateServiceCategoryInput {
  name?: string;
  description?: string;
}

export const createServiceCategory = async (
  input: CreateServiceCategoryInput,
): Promise<MutationResult<ServiceCategory>> => {
  return unwrap(
    api.post("/service-categories/", input, {
      headers: authHeaders(),
    }),
  );
};

export const getServiceCategories = async (): Promise<
  MutationResult<ServiceCategory[]>
> => {
  return unwrap(api.get("/service-categories/"));
};

export const getServiceCategory = async (
  id: string,
): Promise<MutationResult<ServiceCategory>> => {
  return unwrap(api.get(`/service-categories/${id}`));
};

export const updateServiceCategory = async (
  id: string,
  input: UpdateServiceCategoryInput,
): Promise<MutationResult<ServiceCategory>> => {
  return unwrap(
    api.put(`/service-categories/${id}`, input, {
      headers: authHeaders(),
    }),
  );
};

export const deleteServiceCategory = async (
  id: string,
): Promise<MutationResult<{ message: string }>> => {
  return unwrap(
    api.delete(`/service-categories/${id}`, {
      headers: authHeaders(),
    }),
  );
};
