export interface User {
  id: number;
  username: string;
  nickname: string;
  avatar: string;
  email: string;
  role: 'admin' | 'editor' | 'user';
  status: number;
  created_at: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  image: string;
  status: number;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: number;
  order_no: string;
  user_id: number;
  username?: string;
  nickname?: string;
  total_amount: number;
  status: string;
  address: string;
  phone: string;
  remark: string;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  price: number;
  quantity: number;
}

export interface Post {
  id: number;
  user_id: number;
  username: string;
  nickname: string;
  avatar: string;
  title: string;
  content: string;
  images: string;
  like_count: number;
  comment_count: number;
  created_at: string;
}

export interface Comment {
  id: number;
  post_id: number;
  user_id: number;
  username: string;
  nickname: string;
  avatar: string;
  content: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface InfiniteResponse<T> {
  list: T[];
  hasMore: boolean;
  nextCursor: number | null;
}

export interface DashboardStats {
  userCount: number;
  productCount: number;
  orderCount: number;
  postCount: number;
  totalRevenue: number;
  orderByStatus: { status: string; count: number }[];
  productByCategory: { category: string; count: number }[];
  recentDays: { days: string[]; sales: number[]; orders: number[] };
  monthly: { months: string[]; revenue: number[]; orders: number[] };
  topProducts: { name: string; total_sold: number; total_revenue: number }[];
  recentOrders: { order_no: string; total_amount: number; status: string; created_at: string; nickname: string }[];
}
