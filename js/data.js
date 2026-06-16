const DataStore = (function() {
  const STORAGE_KEY = 'drycleaning_clothes';

  const CLOTHES_TYPES = {
    coat: { name: '外套', price: 35 },
    suit: { name: '西服', price: 50 },
    dress: { name: '裙装', price: 30 },
    downcoat: { name: '羽绒服', price: 60 },
    shirt: { name: '衬衫', price: 20 },
    pants: { name: '裤装', price: 25 },
    sweater: { name: '毛衣', price: 30 }
  };

  const STATUS_LIST = [
    { value: 'received', name: '收衣', order: 1 },
    { value: 'washing', name: '洗涤', order: 2 },
    { value: 'ironing', name: '熨烫', order: 3 },
    { value: 'inspection', name: '质检', order: 4 },
    { value: 'ready', name: '待取', order: 5 },
    { value: 'picked', name: '已取', order: 6 }
  ];

  function getAllClothes() {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('读取数据失败:', e);
      return [];
    }
  }

  function saveAllClothes(clothes) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clothes));
      return true;
    } catch (e) {
      console.error('保存数据失败:', e);
      return false;
    }
  }

  function addClothes(clothesItem) {
    const all = getAllClothes();
    all.push(clothesItem);
    return saveAllClothes(all);
  }

  function updateClothes(id, updates) {
    const all = getAllClothes();
    const index = all.findIndex(item => item.id === id);
    if (index === -1) return false;
    all[index] = { ...all[index], ...updates };
    return saveAllClothes(all);
  }

  function getClothesById(id) {
    const all = getAllClothes();
    return all.find(item => item.id === id) || null;
  }

  function getClothesByCode(pickupCode) {
    const all = getAllClothes();
    return all.find(item => item.pickupCode === pickupCode.toUpperCase()) || null;
  }

  function getClothesByPhone(phone) {
    const all = getAllClothes();
    return all.filter(item => item.phone === phone);
  }

  function getClothesByStatus(status) {
    const all = getAllClothes();
    return all.filter(item => item.status === status);
  }

  function deleteClothes(id) {
    const all = getAllClothes();
    const filtered = all.filter(item => item.id !== id);
    return saveAllClothes(filtered);
  }

  function clearAll() {
    localStorage.removeItem(STORAGE_KEY);
  }

  function generateId() {
    return 'cl_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  function generatePickupCode() {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    const all = getAllClothes();
    const existingCodes = all.map(item => item.pickupCode);
    
    let code;
    let attempts = 0;
    do {
      code = '';
      for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      attempts++;
    } while (existingCodes.includes(code) && attempts < 1000);
    
    return code;
  }

  function getOverdueClothes() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = formatDate(today);
    
    const all = getAllClothes();
    return all.filter(item => {
      return item.status === 'ready' && item.pickupDate < todayStr;
    });
  }

  function getOverdueDays(pickupDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const pickup = new Date(pickupDate);
    pickup.setHours(0, 0, 0, 0);
    const diffTime = today.getTime() - pickup.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  }

  function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatDateTime(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  }

  function getTodayDate() {
    return formatDate(new Date());
  }

  function getDailyStats(dateStr) {
    const all = getAllClothes();
    const received = all.filter(item => {
      const receivedDate = item.receivedAt ? item.receivedAt.substring(0, 10) : '';
      return receivedDate === dateStr;
    });
    const picked = all.filter(item => {
      const pickedDate = item.pickedAt ? item.pickedAt.substring(0, 10) : '';
      return pickedDate === dateStr && item.status === 'picked';
    });
    
    const totalReceivable = received.reduce((sum, item) => sum + (item.totalPrice || 0), 0);
    const totalReceived = picked.reduce((sum, item) => {
      if (item.isPaid) {
        return sum + (item.totalPrice || 0);
      }
      return sum;
    }, 0);
    
    return {
      date: dateStr,
      receivedCount: received.length,
      pickedCount: picked.length,
      totalReceivable,
      totalReceived,
      receivedList: received,
      pickedList: picked
    };
  }

  function getStats() {
    const all = getAllClothes();
    const today = getTodayDate();
    
    const todayReceived = all.filter(item => {
      const receivedDate = item.receivedAt ? item.receivedAt.substring(0, 10) : '';
      return receivedDate === today;
    }).length;
    
    const todayPicked = all.filter(item => {
      const pickedDate = item.pickedAt ? item.pickedAt.substring(0, 10) : '';
      return pickedDate === today && item.status === 'picked';
    }).length;
    
    const washingCount = all.filter(item => 
      item.status === 'washing' || item.status === 'ironing' || item.status === 'inspection'
    ).length;
    
    const overdueCount = getOverdueClothes().length;
    
    return {
      todayReceived,
      todayPicked,
      washingCount,
      overdueCount,
      totalCount: all.length,
      activeCount: all.filter(item => item.status !== 'picked').length,
      pickedCount: all.filter(item => item.status === 'picked').length
    };
  }

  function getClothesTypes() {
    return CLOTHES_TYPES;
  }

  function getStatusList() {
    return STATUS_LIST;
  }

  function getStatusName(statusValue) {
    const status = STATUS_LIST.find(s => s.value === statusValue);
    return status ? status.name : statusValue;
  }

  function getNextStatus(currentStatus) {
    const currentIndex = STATUS_LIST.findIndex(s => s.value === currentStatus);
    if (currentIndex === -1 || currentIndex >= STATUS_LIST.length - 1) {
      return null;
    }
    return STATUS_LIST[currentIndex + 1].value;
  }

  return {
    getAllClothes,
    saveAllClothes,
    addClothes,
    updateClothes,
    getClothesById,
    getClothesByCode,
    getClothesByPhone,
    getClothesByStatus,
    deleteClothes,
    clearAll,
    generateId,
    generatePickupCode,
    getOverdueClothes,
    getOverdueDays,
    formatDate,
    formatDateTime,
    getTodayDate,
    getDailyStats,
    getStats,
    getClothesTypes,
    getStatusList,
    getStatusName,
    getNextStatus
  };
})();
