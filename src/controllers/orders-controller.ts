import { Request, Response, NextFunction } from "express";
import { AppError } from "@/utils/AppError";
import { knex } from "@/database/knex";
import { z } from "zod";

class OrdersController {
  async create(request: Request, response: Response, next: NextFunction) {
    try {
      const bodySchema = z.object({
        table_sessions_id: z.number(),
        product_id: z.number(),
        quantity: z.number(),
      });

      const { table_sessions_id, product_id, quantity } = bodySchema.parse(
        request.body
      );

      const session = await knex<TableSessionsRepository>("tables_sessions")
        .where({ id: table_sessions_id })
        .first();

      if (!session) {
        throw new AppError("Session not found", 404);
      }

      if (session.closed_at) {
        throw new AppError("Session already closed", 400);
      }

      const product = await knex<ProductRepository>("products")
        .where({ id: product_id })
        .first();

      if (!product) {
        throw new AppError("Product not found", 404);
      }

      await knex<OrderRepository>("orders").insert({
        table_sessions_id,
        product_id,
        quantity,
        price: product.price,
      });

      return response.status(201).json();
    } catch (error) {
      next(error);
    }
  }

  async index(request: Request, response: Response, next: NextFunction) {
    try {
      const { table_sessions_id } = request.params;

      const orders = await knex<OrderRepository>("orders")
        .select(
          "orders.id",
          "orders.table_sessions_id",
          "orders.product_id",
          "products.name",
          "orders.price",
          "orders.quantity",
          knex.raw("(orders.quantity * orders.price) AS total"),
          "orders.created_at",
          "orders.updated_at"
        )
        .join("products", "products.id", "orders.product_id")
        .where({ table_sessions_id: Number(table_sessions_id) })
        .orderBy("orders.created_at", "desc");

      return response.json(orders);
    } catch (error) {
      next(error);
    }
  }

  async show(request: Request, response: Response, next: NextFunction) {
    try {
      const { table_sessions_id } = request.params;

      const orders = await knex<OrderRepository>("orders")
        .select(
          knex.raw("COALESCE(SUM(orders.quantity * orders.price), 0) AS total"),
          knex.raw("COALESCE(SUM(orders.quantity), 0) AS quantity")
        )
        .join("products", "products.id", "orders.product_id")
        .where({ table_sessions_id: Number(table_sessions_id) })
        .orderBy("orders.created_at", "desc")
        .first();

      return response.json(orders);
    } catch (error) {
      next(error);
    }
  }
}

export { OrdersController };
