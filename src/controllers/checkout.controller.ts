import type { Request, Response } from 'express';
import { processNaiveCheckout } from '../services/naive-checkout.service.js';
import { processAtomicCheckout } from '../services/atomic-checkout.service.js';
import { orderQueue } from '../queues/order.queue.js';

interface CheckoutRequestBody {
  userId: number;
  productId: string;
  quantity: number;
}

function parseAndValidateCheckoutInput(body: any): CheckoutRequestBody | null {
  const { userId, productId, quantity } = body;

  const parsedUserId = Number(userId);
  const parsedQuantity = Number(quantity);

  if (
    !Number.isInteger(parsedUserId) || parsedUserId <= 0 ||
    typeof productId !== 'string' || productId.trim() === '' ||
    !Number.isInteger(parsedQuantity) || parsedQuantity <= 0
  ) {
    return null;
  }

  return {
    userId: parsedUserId,
    productId: productId.trim(),
    quantity: parsedQuantity,
  };
}

export async function handleNaiveCheckout(req: Request, res: Response) {
  try {
    const input = parseAndValidateCheckoutInput(req.body);
    if (!input) {
      return res.status(400).json({ success: false, error: 'Invalid input' });
    }

    const result = await processNaiveCheckout(input);
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

export async function handleAtomicCheckout(req: Request, res: Response) {
  try {
    const input = parseAndValidateCheckoutInput(req.body);
    if (!input) {
      return res.status(400).json({ success: false, error: 'Invalid input' });
    }

    const result = await processAtomicCheckout(input);
    await orderQueue.add('order.completed', {
    orderId: result.orderId,
    userId: input.userId,
    productId: input.productId,
    totalAmount: result.orderId, // or pass totalAmount from service if returned
});
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}