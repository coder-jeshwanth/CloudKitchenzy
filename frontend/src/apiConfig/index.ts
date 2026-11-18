const rawApiBase = import.meta.env.VITE_API_BASE_URL;
export const BASE_URL = (rawApiBase && typeof rawApiBase === 'string' && rawApiBase.trim() !== '')
  ? rawApiBase.trim()
  : (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1')
    ? ''
    : 'http://localhost:8081';

/**
 * Resolves full media URL (images, alarm audio) across local development and production.
 */
export const getFullMediaUrl = (path?: string | null): string => {
  if (!path || !path.trim()) return '';
  if (path.startsWith('blob:') || path.startsWith('data:')) {
    return path;
  }
  let cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath.startsWith('/uploads/audio/')) {
    cleanPath = cleanPath.replace('/uploads/audio/', '/api/admin/packaging/alarm/audio/');
  }
  if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
    if (cleanPath.includes('/uploads/audio/')) {
      cleanPath = cleanPath.replace('/uploads/audio/', '/api/admin/packaging/alarm/audio/');
    }
    return cleanPath;
  }
  return `${BASE_URL}${cleanPath}`;
};

// Helper to construct request headers with the stored auth token
const getAuthHeaders = () => {
  const token = localStorage.getItem('accessToken');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
};

/**
 * Initiates admin login by requesting an OTP.
 */
export const sendOtp = async (email: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to send OTP code');
  }
  return data;
};

export interface LoginResponseData {
  statusCode: number;
  message: string;
  name: string;
  accessToken: string;
  needsOnboarding?: boolean;
  kitchenName?: string;
}

export interface OnboardingData {
  name: string;
  gender: string;
  dob: string;
  kitchenName: string;
}

/**
 * Verifies the login OTP code and retrieves the access token.
 */
export const verifyOtp = async (email: string, otpCode: string): Promise<LoginResponseData> => {
  const response = await fetch(`${BASE_URL}/api/admin/login/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, otp: otpCode })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Invalid or expired OTP');
  }
  return data;
};

/**
 * Completes admin onboarding by updating personal details and creating/linking the kitchen.
 */
export const completeOnboarding = async (onboardingData: OnboardingData): Promise<LoginResponseData> => {
  const response = await fetch(`${BASE_URL}/api/admin/onboard`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(onboardingData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to complete onboarding');
  }
  return data;
};

/**
 * Fetches the complete category and item hierarchy.
 */
export const fetchCategoriesAndItems = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/inventoryCategory/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch categories and items');
  }
  return data;
};

/**
 * Adds a new inventory category.
 */
export const addCategory = async (name: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/inventoryCategory/add`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add category');
  }
  return data;
};

/**
 * Adds a new item to an inventory category.
 */
export const addItem = async (inventoryCategoryID: number, name: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/inventoryItem/add`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ inventoryCategoryID, name })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add item');
  }
  return data;
};

/**
 * Updates an existing inventory item's name and/or image.
 */
export const updateInventoryItem = async (itemId: number, name?: string, imageFile?: File | null) => {
  const formData = new FormData();
  if (name !== undefined && name !== null) {
    formData.append('name', name);
  }
  if (imageFile) {
    formData.append('image', imageFile);
  }

  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${BASE_URL}/api/admin/inventoryItem/update/${itemId}`, {
    method: 'PUT',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: formData
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update inventory item');
  }
  return data;
};

/**
 * Adds a new incoming inventory transaction.
 */
export const addIncomingInventory = async (data: any, imageFile: File | null) => {
  const formData = new FormData();
  formData.append('data', JSON.stringify(data));
  if (imageFile) {
    formData.append('image', imageFile);
  }

  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${BASE_URL}/api/admin/Incoming_Inventory/add`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: formData
  });
  
  const resData = await response.json();
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to add incoming inventory');
  }
  return resData;
};

/**
 * Adds a new outgoing/sold inventory transaction.
 */
export const addOutgoingInventory = async (data: any, imageFile: File | null) => {
  const formData = new FormData();
  formData.append('data', JSON.stringify(data));
  if (imageFile) {
    formData.append('image', imageFile);
  }

  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${BASE_URL}/api/admin/outgoing_Inventory/add`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: formData
  });

  const resData = await response.json();
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to add outgoing inventory');
  }
  return resData;
};

/**
 * Fetches all incoming inventory transactions.
 */
export const fetchAllIncomingInventory = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/Incoming_Inventory/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch incoming inventory records');
  }
  return data;
};

/**
 * Fetches all outgoing inventory transactions.
 */
export const fetchAllOutgoingInventory = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/outgoing_Inventory/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch outgoing inventory records');
  }
  return data;
};

/**
 * Fetches outgoing inventory transactions filtered by type from the backend.
 */
export const fetchOutgoingInventoryByType = async (type: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/outgoing_Inventory/type/${type}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || `Failed to fetch outgoing inventory of type ${type}`);
  }
  return data;
};

/**
 * Fetches all delivery apps.
 */
export const fetchDeliveryApps = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/deliveryApp`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch delivery apps');
  }
  return data;
};

/**
 * Adds a new delivery app.
 */
export const addDeliveryApp = async (name: string, overallPercentage: number, profitPercentage: number = 0, imageUrl?: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/deliveryApp/add`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name, Overall_percentage: overallPercentage, overallPercentage, profitPercentage, imageUrl })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add delivery app');
  }
  return data;
};

/**
 * Uploads an image for a delivery platform.
 */
export const uploadDeliveryAppImage = async (file: File) => {
  const formData = new FormData();
  formData.append('image', file);

  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${BASE_URL}/api/admin/deliveryApp/upload-image`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: formData
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to upload platform image');
  }
  return data;
};

/**
 * Updates all delivery apps.
 */
export const updateDeliveryApps = async (apps: { id: string | number | null; name: string; overallPercentage: number; profitPercentage?: number; imageUrl?: string }[]) => {
  const formattedApps = apps.map(app => {
    let numericId: number | null = null;
    if (app.id !== null && app.id !== undefined && !isNaN(Number(app.id))) {
      const idStr = String(app.id);
      if (idStr.length > 10) {
        numericId = null;
      } else {
        numericId = Number(app.id);
      }
    }
    return {
      id: numericId,
      name: app.name,
      overallPercentage: app.overallPercentage,
      overallPercentrage: app.overallPercentage,
      profitPercentage: app.profitPercentage !== undefined ? app.profitPercentage : 0,
      imageUrl: app.imageUrl || null
    };
  });

  const response = await fetch(`${BASE_URL}/api/admin/deliveryApp`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(formattedApps)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update delivery apps');
  }
  return data;
};

/**
 * Adds a new menu category.
 */
export const addMenuCategory = async (name: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/category/add`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to add menu category');
  }
  return data;
};

/**
 * Fetches all menu categories.
 */
export const fetchMenuCategories = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/category/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch menu categories');
  }
  return data;
};

/**
 * Renames a menu category.
 */
export const renameMenuCategory = async (id: number, name: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/category/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to rename menu category');
  }
  return data;
};

/**
 * Deletes a menu category.
 */
export const deleteMenuCategory = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/category/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete menu category');
  }
  return data;
};

/**
 * Reorders menu categories in the database.
 */
export const reorderMenuCategories = async (categoryIds: number[]) => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/category/reorder`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(categoryIds)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to reorder menu categories');
  }
  return data;
};

/**
 * Reorders food items within a category or globally in the database.
 */
export const reorderFoodItems = async (itemIds: number[], categoryId?: number) => {
  const url = categoryId
    ? `${BASE_URL}/api/admin/menu/item/reorder?categoryId=${categoryId}`
    : `${BASE_URL}/api/admin/menu/item/reorder`;
  const response = await fetch(url, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(itemIds)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to reorder food items');
  }
  return data;
};

/**
 * Adds a new food item.
 */
export const addFoodItem = async (data: any, imageFile: File | null) => {
  const token = localStorage.getItem('accessToken');
  let response: Response;

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(data));
    formData.append('image', imageFile);

    response = await fetch(`${BASE_URL}/api/admin/menu/item/add`, {
      method: 'POST',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/menu/item/add`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  }

  const resData = await response.json().catch(() => ({ message: `HTTP ${response.status}: Server returned invalid response` }));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Please log in again.');
    }
    throw new Error(resData.message || 'Failed to create food item');
  }
  return resData;
};

/**
 * Updates an existing food item.
 */
export const updateFoodItem = async (id: number, data: any, imageFile: File | null) => {
  const token = localStorage.getItem('accessToken');
  let response: Response;

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(data));
    formData.append('image', imageFile);

    response = await fetch(`${BASE_URL}/api/admin/menu/item/${id}`, {
      method: 'PUT',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/menu/item/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  }

  const resData = await response.json().catch(() => ({ message: `HTTP ${response.status}: Server returned invalid response` }));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Your session has expired. Please log in again.');
    }
    throw new Error(resData.message || 'Failed to update food item');
  }
  return resData;
};

/**
 * Fetches all food items.
 */
export const fetchAllFoodItems = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/item/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch food items');
  }
  return data;
};

/**
 * Deletes a food item.
 */
export const deleteFoodItem = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/menu/item/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete food item');
  }
  return data;
};

/* ================= PACKAGING APIs ================= */

/**
 * Fetches all packaging items.
 */
export const fetchPackagingAll = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch packaging items');
  }
  return data;
};

/**
 * Fetches packaging analysis stats.
 */
export const fetchPackagingStats = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/stats`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch packaging stats');
  }
  return data;
};

/**
 * Adds a new packaging item or updates stock with optional bill image.
 */
export const addPackaging = async (data: any, imageFile: File | null) => {
  const token = localStorage.getItem('accessToken');
  let response: Response;

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(data));
    formData.append('image', imageFile);

    response = await fetch(`${BASE_URL}/api/admin/packaging/add`, {
      method: 'POST',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/packaging/add`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  }

  const resData = await response.json().catch(() => ({ message: `HTTP ${response.status}: Server returned invalid response` }));
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to add packaging item');
  }
  return resData;
};

/**
 * Updates an existing packaging item.
 */
export const updatePackaging = async (id: number, data: any, imageFile: File | null) => {
  const token = localStorage.getItem('accessToken');
  let response: Response;

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(data));
    formData.append('image', imageFile);

    response = await fetch(`${BASE_URL}/api/admin/packaging/${id}`, {
      method: 'PUT',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/packaging/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
  }

  const resData = await response.json().catch(() => ({ message: `HTTP ${response.status}: Server returned invalid response` }));
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to update packaging item');
  }
  return resData;
};

/**
 * Toggles the isActive status of a packaging item.
 */
export const togglePackagingStatus = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/${id}/toggle-status`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to toggle packaging status');
  }
  return data;
};

/**
 * Reports damage on a packaging container and deducts from stock.
 */
export const reportPackagingDamage = async (data: any) => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/damage`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data)
  });
  const resData = await response.json().catch(() => ({ message: `HTTP ${response.status}: Server returned invalid response` }));
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to report packaging damage');
  }
  return resData;
};

/**
 * Deletes a packaging item.
 */
export const deletePackaging = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete packaging item');
  }
  return data;
};

/**
 * Fetches purchase history and stats for a particular packaging container.
 */
export const fetchPackagingContainerHistory = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/${id}/history`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch container history');
  }
  return data;
};

/**
 * Fetches all packaging purchase transactions.
 */
export const fetchAllPackagingPurchases = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/history/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch all packaging purchases');
  }
  return data;
};

/**
 * Uploads a custom alarm music file for low stock packaging alert.
 */
export const uploadPackagingAlarmAudio = async (audioFile: File) => {
  const token = localStorage.getItem('accessToken');
  const formData = new FormData();
  formData.append('file', audioFile);

  const response = await fetch(`${BASE_URL}/api/admin/packaging/alarm/upload`, {
    method: 'POST',
    headers: {
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    },
    body: formData
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to upload packaging alarm music');
  }
  return data;
};

/**
 * Checks for any active unacknowledged packaging low-stock alarms.
 */
export const fetchActivePackagingAlarms = async () => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/alarm/active`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch active packaging alarms');
  }
  return data;
};

/**
 * Acknowledges/dismisses low stock alarm so it won't ring again until restocked.
 */
export const acknowledgePackagingAlarm = async (itemIds?: number[]) => {
  const response = await fetch(`${BASE_URL}/api/admin/packaging/alarm/acknowledge`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(itemIds && itemIds.length > 0 ? { itemIds } : {})
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to acknowledge packaging alarm');
  }
  return data;
};

/* ================= ORDERS APIs ================= */

/**
 * Fetches all customer and delivery orders.
 */
export const fetchOrdersAll = async (fromDate?: string, toDate?: string) => {
  let url = `${BASE_URL}/api/admin/orders/all`;
  const params = new URLSearchParams();
  if (fromDate && fromDate.trim()) params.append('fromDate', fromDate.trim());
  if (toDate && toDate.trim()) params.append('toDate', toDate.trim());
  if (params.toString()) {
    url += `?${params.toString()}`;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch orders');
  }
  return data;
};

/**
 * Creates a new customer or delivery order.
 */
export const createOrder = async (orderData: any) => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(orderData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to place order');
  }
  return data;
};

/**
 * Places multiple customer or delivery orders in bulk.
 */
export const bulkCreateOrders = async (ordersData: any[]) => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/bulk-create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(ordersData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to bulk place orders');
  }
  return data;
};

/**
 * Fetches all existing external order IDs to prevent duplicate bulk uploads.
 */
export const fetchExistingExternalOrderIds = async (): Promise<string[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/existing-external-ids`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch existing external order IDs');
  }
  return data;
};

/**
 * Updates the status of an existing order.
 */
export const updateOrderStatus = async (orderId: number, status: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/${orderId}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ status })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update order status');
  }
  return data;
};

/**
 * Updates the date and time of an existing order.
 */
export const updateOrderDateTime = async (orderId: number, createdAt: string) => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/${orderId}/datetime`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ createdAt })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update order date and time');
  }
  return data;
};

/**
 * Deletes / cancels an order.
 */
export const deleteOrder = async (orderId: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/orders/${orderId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete order');
  }
  return data;
};

/**
 * Fetches all platform payout records.
 */
export const fetchPayoutsAll = async (platform?: string, fromDate?: string, toDate?: string) => {
  let url = `${BASE_URL}/api/admin/payouts/all`;
  const params = new URLSearchParams();
  if (platform && platform.trim() && platform !== 'ALL') params.append('platform', platform.trim());
  if (fromDate && fromDate.trim()) params.append('fromDate', fromDate.trim());
  if (toDate && toDate.trim()) params.append('toDate', toDate.trim());
  if (params.toString()) {
    url += `?${params.toString()}`;
  }

  const response = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch payouts');
  }
  return data;
};

/**
 * Creates a new payout entry.
 */
export const createPayout = async (payoutData: {
  platform: string;
  amount: number;
  payoutDate?: string;
  periodFrom?: string;
  periodTo?: string;
  notes?: string;
}) => {
  const response = await fetch(`${BASE_URL}/api/admin/payouts/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payoutData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to record payout');
  }
  return data;
};

/**
 * Updates an existing payout entry.
 */
export const updatePayout = async (
  payoutId: number,
  payoutData: {
    platform: string;
    amount: number;
    payoutDate?: string;
    periodFrom?: string;
    periodTo?: string;
    notes?: string;
  }
) => {
  const response = await fetch(`${BASE_URL}/api/admin/payouts/${payoutId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payoutData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update payout');
  }
  return data;
};

/**
 * Deletes a payout entry.
 */
export const deletePayout = async (payoutId: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/payouts/${payoutId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete payout');
  }
  return data;
};

export interface KitchenInfo {
  id: number;
  name: string;
  userId: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Fetches the currently authenticated user's kitchen profile.
 */
export const fetchCurrentKitchen = async (): Promise<KitchenInfo | null> => {
  try {
    const response = await fetch(`${BASE_URL}/api/admin/kitchen`, {
      method: 'GET',
      headers: getAuthHeaders()
    });
    if (response.status === 404) {
      return null;
    }
    const data = await response.json();
    if (!response.ok) {
      return null;
    }
    return data;
  } catch (err) {
    console.warn('Could not fetch current kitchen:', err);
    return null;
  }
};

/**
 * Updates or sets the current kitchen name.
 */
export const saveKitchenName = async (name: string): Promise<KitchenInfo> => {
  const response = await fetch(`${BASE_URL}/api/admin/kitchen`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ name })
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update kitchen name');
  }
  return data;
};

/* =========================================================================
   RECIPE ENGINE APIS
   ========================================================================= */

export interface RecipeIngredientDto {
  id?: number;
  inventoryItemId?: number;
  ingredientName: string;
  startingStock: number;
  remainingStock: number;
  consumedUnits: number;
  unit: string;
  costPerUnit: number;
  subtotalCost: number;
}

export interface RecipeVariantDto {
  id?: number;
  variantName: string;
  recipeUnits: number;
  variantCost: number;
  sellingPrice?: number;
}

export interface RecipeDto {
  id: number;
  kitchenId: number;
  name: string;
  description?: string;
  imageUrl?: string;
  totalCost: number;
  yieldVolume?: number;
  unit?: string;
  currentStock?: number;
  costPerUnit?: number;
  isActive: boolean;
  ingredients: RecipeIngredientDto[];
  variants?: RecipeVariantDto[];
  createdAt?: string;
  updatedAt?: string;
  preparationDate?: string;
}

export interface RecipeStatsDto {
  totalRecipes: number;
  activeRecipes: number;
  inactiveRecipes: number;
}

/**
 * Fetches all recipes for the current kitchen, with optional status filter (ALL, ACTIVE, INACTIVE).
 */
export const fetchRecipes = async (status?: string): Promise<RecipeDto[]> => {
  const query = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
  const response = await fetch(`${BASE_URL}/api/admin/recipes/all${query}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch recipes');
  }
  return data;
};

/**
 * Fetches recipe statistics (total, active, inactive count).
 */
export const fetchRecipeStats = async (): Promise<RecipeStatsDto> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/stats`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch recipe statistics');
  }
  return data;
};

/**
 * Fetches a single recipe by its ID.
 */
export const fetchRecipeById = async (id: number): Promise<RecipeDto> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/${id}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch recipe details');
  }
  return data;
};

/**
 * Creates a new recipe with optional multipart image upload.
 */
export const addRecipe = async (recipeData: Partial<RecipeDto>, imageFile?: File | null): Promise<RecipeDto> => {
  let response: Response;
  const token = localStorage.getItem('accessToken');
  const authHeader: Record<string, string> = token ? { 'Authorization': `Bearer ${token}` } : {};

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(recipeData));
    formData.append('image', imageFile);
    response = await fetch(`${BASE_URL}/api/admin/recipes/add`, {
      method: 'POST',
      headers: authHeader,
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/recipes/add`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(recipeData)
    });
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to save recipe');
  }
  return data;
};

/**
 * Updates an existing recipe with optional multipart image upload.
 */
export const updateRecipe = async (id: number, recipeData: Partial<RecipeDto>, imageFile?: File | null): Promise<RecipeDto> => {
  let response: Response;
  const token = localStorage.getItem('accessToken');
  const authHeader: Record<string, string> = token ? { 'Authorization': `Bearer ${token}` } : {};

  if (imageFile) {
    const formData = new FormData();
    formData.append('data', JSON.stringify(recipeData));
    formData.append('image', imageFile);
    response = await fetch(`${BASE_URL}/api/admin/recipes/${id}`, {
      method: 'PUT',
      headers: authHeader,
      body: formData
    });
  } else {
    response = await fetch(`${BASE_URL}/api/admin/recipes/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(recipeData)
    });
  }

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update recipe');
  }
  return data;
};

/**
 * Toggles a recipe's active/inactive status.
 */
export const toggleRecipeStatus = async (id: number): Promise<{ statusCode: number; message: string }> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/${id}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to toggle recipe status');
  }
  return data;
};

/**
 * Deletes a recipe by its ID.
 */
export const deleteRecipe = async (id: number): Promise<{ statusCode: number; message: string }> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete recipe');
  }
  return data;
};

export interface RecipeTransactionDto {
  id?: number;
  kitchenId?: number;
  recipeId: number;
  recipeName?: string;
  transactionType: 'INCOMING' | 'SOLD' | 'WASTAGE' | string;
  units: number;
  amount: number;
  orderId?: number;
  orderNumber?: string;
  notes?: string;
  timestamp?: string;
  date?: string;
  unit?: string;
}

export interface LinkedRecipeDto {
  id?: number;
  recipeId: number;
  recipeName?: string;
  recipeUnits: number;
  unit?: string;
  cost?: number;
}

/**
 * Records a recipe transaction (INCOMING, SOLD, or WASTAGE).
 */
export const recordRecipeTransaction = async (
  recipeId: number,
  data: { transactionType: 'INCOMING' | 'SOLD' | 'WASTAGE'; units: number; amount?: number; notes?: string; date?: string; unit?: string }
): Promise<RecipeTransactionDto> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/${recipeId}/transaction`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(data)
  });
  const resData = await response.json();
  if (!response.ok) {
    throw new Error(resData.message || 'Failed to record recipe transaction');
  }
  return resData;
};

/**
 * Fetches transaction history for a recipe.
 */
export const fetchRecipeTransactions = async (recipeId: number): Promise<RecipeTransactionDto[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/${recipeId}/transactions`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch recipe transactions');
  }
  return data;
};

/**
 * Fetches all recipe transactions across the kitchen.
 */
export const fetchAllRecipeTransactions = async (): Promise<RecipeTransactionDto[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/recipes/transactions/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    return [];
  }
  return Array.isArray(data) ? data : [];
};

// ==========================================
// STAFF & SALARY MANAGEMENT API
// ==========================================

export interface StaffRecord {
  id: number;
  kitchenId?: number;
  name: string;
  phoneNumber: string;
  dateOfBirth?: string;
  gender: string;
  workingTime: string; // 'Full Time' | 'Part Time'
  salary: number;
  createdAt?: string;
  updatedAt?: string;
  totalSalaryPaid?: number;
  lastPaymentDate?: string;
  paymentCount?: number;
}

export interface StaffSalaryPaymentRecord {
  id: number;
  kitchenId?: number;
  staffId: number;
  staffName: string;
  amount: number;
  paymentDate: string;
  paymentMonth?: string;
  paymentMode?: string;
  notes?: string;
  createdAt?: string;
}

export const fetchStaffAll = async (): Promise<StaffRecord[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch staff list');
  }
  return Array.isArray(data) ? data : [];
};

export const fetchStaffById = async (id: number): Promise<StaffRecord> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/${id}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to fetch staff details');
  }
  return data;
};

export const createStaff = async (staffData: {
  name: string;
  phoneNumber: string;
  dateOfBirth?: string;
  gender: string;
  workingTime: string;
  salary: number;
}): Promise<StaffRecord> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(staffData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create staff');
  }
  return data;
};

export const updateStaff = async (
  id: number,
  staffData: {
    name: string;
    phoneNumber: string;
    dateOfBirth?: string;
    gender: string;
    workingTime: string;
    salary: number;
  }
): Promise<StaffRecord> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(staffData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update staff');
  }
  return data;
};

export const deleteStaff = async (id: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete staff');
  }
  return data;
};

export const payStaffSalary = async (paymentData: {
  staffId: number;
  amount: number;
  paymentDate?: string;
  paymentMonth?: string;
  paymentMode?: string;
  notes?: string;
}): Promise<StaffSalaryPaymentRecord> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/pay-salary`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(paymentData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to record salary payment');
  }
  return data;
};

export const fetchStaffSalaryPaymentsAll = async (): Promise<StaffSalaryPaymentRecord[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/salaries/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch salary payments');
  }
  return Array.isArray(data) ? data : [];
};

export const fetchStaffSalaryPaymentsByStaffId = async (staffId: number): Promise<StaffSalaryPaymentRecord[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/salaries/staff/${staffId}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch staff salary history');
  }
  return Array.isArray(data) ? data : [];
};

export const deleteStaffSalaryPayment = async (paymentId: number) => {
  const response = await fetch(`${BASE_URL}/api/admin/staff/salaries/${paymentId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete salary payment record');
  }
  return data;
};

// ==========================================
// INVEST MORE API CLIENT
// ==========================================

export interface InvestPartnerApiData {
  id?: number | string;
  name: string;
  photo?: string;
  phone?: string;
  email?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvestmentPlanApiData {
  id?: number | string;
  partnerId: number | string;
  partnerName?: string;
  partnerPhoto?: string;
  planTitle: string;
  investmentMode?: string;
  selectedCategoryIds?: number[];
  selectedFoodItemIds?: number[];
  selectedVariantKeys?: string[];
  selectedVariantNames?: string[];
  selectedItemNames?: string[];
  targetPlates?: number;
  totalInvestment: number;
  projectedRevenue?: number;
  targetProfit?: number;
  roiPercentage?: number;
  estimatedDays?: number;
  dailySalesVelocity?: number;
  ingredients?: any[];
  packagings?: any[];
  stockFunded?: boolean;
  stockFundedAt?: string;
  inventoryAlreadyInDb?: boolean;
  inventoryAddedDate?: string;
  packagingAlreadyInDb?: boolean;
  packagingAddedDate?: string;
  status?: string;
  amountReceived?: number;
  extraAmount?: number;
  remainingPackaging?: string;
  createdAt?: string;
  updatedAt?: string;
  ownershipRecords?: any[];
}

export interface InvestStockOwnershipApiData {
  id?: number | string;
  partnerId: number | string;
  partnerName?: string;
  planId?: number | string;
  itemType: 'inventory' | 'packaging';
  itemId: number;
  itemName: string;
  quantity: number;
  unit?: string;
  amount: number;
  timestamp?: string;
  createdAt?: string;
}

export const fetchInvestPartners = async (): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/partners/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch investment partners');
  }
  return Array.isArray(data) ? data : [];
};

export const createInvestPartner = async (partnerData: InvestPartnerApiData): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/partners/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(partnerData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create partner');
  }
  return data;
};

export const updateInvestPartner = async (id: number | string, partnerData: InvestPartnerApiData): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/partners/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(partnerData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update partner');
  }
  return data;
};

export const deleteInvestPartner = async (id: number | string): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/partners/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete partner');
  }
  return data;
};

export const fetchInvestmentPlans = async (): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/plans/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch investment plans');
  }
  return Array.isArray(data) ? data : [];
};

export const createInvestmentPlan = async (planData: InvestmentPlanApiData): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/plans/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(planData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to create investment plan');
  }
  return data;
};

export const updateInvestmentPlan = async (id: number | string, planData: Partial<InvestmentPlanApiData>): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/plans/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(planData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to update investment plan');
  }
  return data;
};

export const deleteInvestmentPlan = async (id: number | string): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/plans/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete investment plan');
  }
  return data;
};

export const fetchInvestStockOwnership = async (): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/ownership/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch stock ownership records');
  }
  return Array.isArray(data) ? data : [];
};

export const createInvestStockOwnership = async (ownershipData: InvestStockOwnershipApiData): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/ownership/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(ownershipData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to record stock ownership');
  }
  return data;
};

export const createInvestStockOwnershipBatch = async (batch: InvestStockOwnershipApiData[]): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/ownership/batch`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(batch)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to record stock ownership batch');
  }
  return Array.isArray(data) ? data : [];
};

export const deleteInvestStockOwnership = async (id: number | string): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/ownership/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete stock ownership record');
  }
  return data;
};

/**
 * Fetches all food items specifically for the Invest module.
 */
export const fetchInvestFoodItems = async (): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/food-items`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch food items for invest');
  }
  return Array.isArray(data) ? data : [];
};

/**
 * Fetches all orders specifically for the Invest module / investment plan.
 */
export const fetchInvestOrders = async (planId?: number | string, foodItemId?: number | string): Promise<any[]> => {
  const params = new URLSearchParams();
  if (planId) params.append('planId', String(planId));
  if (foodItemId) params.append('foodItemId', String(foodItemId));
  const query = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${BASE_URL}/api/admin/invest/orders${query}`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch orders for invest');
  }
  return Array.isArray(data) ? data : [];
};

/**
 * Fetches orders specifically matching an investment plan by ID.
 */
export const fetchPlanOrders = async (planId: number | string): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/plans/${planId}/orders`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || `Failed to fetch orders for plan ${planId}`);
  }
  return Array.isArray(data) ? data : [];
};

export interface InvestPartnerPaymentApiData {
  id?: number | string;
  planId: number | string;
  partnerId: number | string;
  partnerName?: string;
  orderId?: number;
  orderNumber?: string;
  payoutId?: number;
  orderInvestmentAmount?: number;
  amountPaid: number;
  notes?: string;
  paidAt?: string;
  createdAt?: string;
}

export const fetchInvestPartnerPayments = async (): Promise<any[]> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/payments/all`, {
    method: 'GET',
    headers: getAuthHeaders()
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) {
    throw new Error((data && data.message) || 'Failed to fetch partner payments');
  }
  return Array.isArray(data) ? data : [];
};

export const createInvestPartnerPayment = async (paymentData: InvestPartnerPaymentApiData): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/payments/create`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(paymentData)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to record partner payment');
  }
  return data;
};

export const deleteInvestPartnerPayment = async (id: number | string): Promise<any> => {
  const response = await fetch(`${BASE_URL}/api/admin/invest/payments/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || 'Failed to delete partner payment');
  }
  return data;
};








