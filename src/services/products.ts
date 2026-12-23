import { supabase } from '@/integrations/supabase/client';

// Legacy enum type for backward compatibility
export type ProductCategory =
  | 'aromatic'
  | 'new-year'
  | 'mono'
  | 'author'
  | 'edible'
  | 'wedding'
  | 'box'
  | 'gifts'
  | 'balloons'
  | 'vases'
  | 'certificates'
  | 'toys';

export interface Product {
  tilda_uid?: string | null;
  tilda_gallery_hash?: string | null;
  id: string;
  name: string;
  description: string | null;
  price: number;
  old_price: number | null;
  image_url: string;
  images: string[];
  category: ProductCategory | null;
  category_id: string | null;
  article: string | null;
  size: string | null;
  in_stock: boolean;
  is_companion: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductWithCategory extends Product {
  categories?: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export type ProductInsert = Omit<Product, 'id' | 'created_at' | 'updated_at' | 'is_companion'> & {
  is_companion?: boolean;
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type ProductUpdate = Partial<ProductInsert>;

export async function getProducts(options?: {
  categoryId?: string;
  categoryIds?: string[];
  categorySlug?: string;
  category?: ProductCategory | 'all'; // Legacy support
  productIds?: string[]; // Filter by specific product IDs (for collections)
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'default' | 'price-asc' | 'price-desc' | 'newest';
  limit?: number;
  offset?: number;
  inStockOnly?: boolean;
  withDiscountOnly?: boolean;
}) {
  let query = supabase
    .from('products')
    .select('*, categories(id, name, slug)');

  // By default, show only in-stock products (can be overridden)
  if (options?.inStockOnly !== false) {
    query = query.eq('in_stock', true);
  }

  // Filter by specific product IDs (e.g., for collections)
  if (options?.productIds && options.productIds.length > 0) {
    query = query.in('id', options.productIds);
  }

  // Filter by multiple category_ids (new way - multi-select)
  if (options?.categoryIds && options.categoryIds.length > 0) {
    query = query.in('category_id', options.categoryIds);
  }
  // Filter by single category_id
  else if (options?.categoryId) {
    query = query.eq('category_id', options.categoryId);
  }

  // Filter by category slug (joins with categories table)
  if (options?.categorySlug && options.categorySlug !== 'all') {
    query = query.eq('categories.slug', options.categorySlug);
  }

  // Legacy: filter by enum category
  if (options?.category && options.category !== 'all' && !options.categoryId && !options.categoryIds && !options.categorySlug) {
    query = query.eq('category', options.category);
  }

  if (options?.search) {
    query = query.or(`name.ilike.%${options.search}%,description.ilike.%${options.search}%`);
  }

  if (options?.minPrice !== undefined) {
    query = query.gte('price', options.minPrice);
  }

  if (options?.maxPrice !== undefined) {
    query = query.lte('price', options.maxPrice);
  }

  // Filter by discount (has old_price)
  if (options?.withDiscountOnly) {
    query = query.not('old_price', 'is', null);
  }

  if (options?.sortBy === 'price-asc') {
    query = query.order('price', { ascending: true });
  } else if (options?.sortBy === 'price-desc') {
    query = query.order('price', { ascending: false });
  } else if (options?.sortBy === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else {
    // default - по популярности (сначала со скидкой, потом по дате)
    query = query.order('old_price', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false });
  }

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 12) - 1);
  }

  const { data, error } = await query;
  
  if (error) {
    console.error('Error fetching products:', error);
    throw error;
  }

  return data as ProductWithCategory[];
}

export async function getProductById(id: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching product:', error);
    throw error;
  }

  return data as ProductWithCategory | null;
}

export async function getProductsByIds(ids: string[]) {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .in('id', ids);

  if (error) {
    console.error('Error fetching products:', error);
    throw error;
  }

  return data as ProductWithCategory[];
}

export async function getProductsByCategory(categoryId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .eq('category_id', categoryId)
    .eq('in_stock', true)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching products by category:', error);
    throw error;
  }

  return data as ProductWithCategory[];
}

// Товары для ряда «С этим покупают»: позиции, помеченные в админке флагом is_companion
export async function getCompanionProducts(excludeId: string, limit = 8) {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .eq('is_companion', true)
    .eq('in_stock', true)
    .neq('id', excludeId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching companion products:', error);
    throw error;
  }

  return data as ProductWithCategory[];
}

// Похожие товары: та же категория, ближайшие по цене. Берём запас и сортируем на клиенте,
// потому что PostgREST не умеет сортировать по близости к значению.
export async function getSimilarProducts(categoryId: string, excludeId: string, price: number, limit = 8) {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .eq('category_id', categoryId)
    .eq('in_stock', true)
    .neq('id', excludeId)
    .limit(60);

  if (error) {
    console.error('Error fetching similar products:', error);
    throw error;
  }

  return (data as ProductWithCategory[])
    .sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

// Admin functions
export async function createProduct(product: ProductInsert) {
  const { data, error } = await supabase
    .from('products')
    .insert(product)
    .select('*, categories(id, name, slug)')
    .single();

  if (error) {
    console.error('Error creating product:', error);
    throw error;
  }

  return data as ProductWithCategory;
}

export async function updateProduct(id: string, product: ProductUpdate) {
  const { data, error } = await supabase
    .from('products')
    .update(product)
    .eq('id', id)
    .select('*, categories(id, name, slug)')
    .single();

  if (error) {
    console.error('Error updating product:', error);
    throw error;
  }

  return data as ProductWithCategory;
}

export async function deleteProduct(id: string) {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting product:', error);
    throw error;
  }
}

export async function getAllProducts() {
  const { data, error } = await supabase
    .from('products')
    .select('*, categories(id, name, slug)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching all products:', error);
    throw error;
  }

  return data as ProductWithCategory[];
}
