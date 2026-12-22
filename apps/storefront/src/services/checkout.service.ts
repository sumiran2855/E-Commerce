import { indianPhoneSchema, z } from '@nextcommerce/validation';
import {
  ApiClientError,
  apiGateway,
  type CreateOrderRequestDto,
  type OrderRecordDto,
} from '@/lib/api-gateway';

export const checkoutAddressSchema = z.object({
  fullName: z.string().trim().min(2, 'Recipient full name is required'),
  phone: indianPhoneSchema,
  line1: z.string().trim().min(4, 'House/Flat no., building, and street are required'),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  pincode: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian PIN code'),
  landmark: z.string().trim().optional(),
});

export type CheckoutAddressFormValues = z.infer<typeof checkoutAddressSchema>;

export const PRESET_ADDRESSES: Array<CheckoutAddressFormValues & { id: string; label: string }> = [
  {
    id: 'addr-home',
    label: 'Home',
    fullName: 'Aarav Sharma',
    phone: '9876543210',
    line1: '42, 100 Feet Road, Indiranagar',
    line2: 'Near Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    landmark: 'Opposite CMH Park',
  },
  {
    id: 'addr-work',
    label: 'Work',
    fullName: 'Aarav Sharma',
    phone: '9876543210',
    line1: 'Tower B, 5th Floor, Embassy Tech Village',
    line2: 'Outer Ring Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560103',
  },
];

export async function placeCheckoutOrder(payload: CreateOrderRequestDto): Promise<{
  success: boolean;
  order?: OrderRecordDto;
  message: string;
}> {
  try {
    const res = await apiGateway.orders.create(payload);
    return {
      success: true,
      order: res.data,
      message: res.message ?? 'Order created and ready for payment.',
    };
  } catch (err) {
    if (err instanceof ApiClientError) {
      return {
        success: false,
        message:
          err.statusCode === 401
            ? 'Your session expired. Please sign in again to place your order.'
            : err.message,
      };
    }
    return {
      success: false,
      message: 'Unable to reach DMarket API Gateway. Please ensure backend services are running.',
    };
  }
}

export async function fetchCustomerOrders(): Promise<{
  orders: OrderRecordDto[];
  error?: string;
}> {
  try {
    const res = await apiGateway.orders.list(1, 20);
    return { orders: res.data ?? [] };
  } catch (err) {
    if (err instanceof ApiClientError) {
      return { orders: [], error: err.message };
    }
    return { orders: [], error: 'Unable to load orders from API Gateway.' };
  }
}
