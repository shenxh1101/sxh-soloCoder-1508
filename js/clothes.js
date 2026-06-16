const ClothesService = (function() {

  function createClothes(data) {
    const types = DataStore.getClothesTypes();
    const typeInfo = types[data.type] || { name: data.type, price: 0 };
    
    const price = data.price || typeInfo.price;
    const quantity = parseInt(data.quantity) || 1;
    const totalPrice = price * quantity;

    const now = new Date().toISOString();
    const pickupCode = DataStore.generatePickupCode();

    const clothesItem = {
      id: DataStore.generateId(),
      pickupCode: pickupCode,
      type: data.type,
      typeName: typeInfo.name,
      color: data.color,
      quantity: quantity,
      phone: data.phone,
      pickupDate: data.pickupDate,
      price: price,
      totalPrice: totalPrice,
      status: 'received',
      statusHistory: [
        {
          status: 'received',
          timestamp: now,
          operator: '店员'
        }
      ],
      receivedAt: now,
      pickedAt: null,
      isPaid: data.isPaid || false,
      remark: data.remark || ''
    };

    const success = DataStore.addClothes(clothesItem);
    return success ? clothesItem : null;
  }

  function updateStatus(id, newStatus, operator = '店员') {
    const clothes = DataStore.getClothesById(id);
    if (!clothes) return false;

    const now = new Date().toISOString();
    
    const historyEntry = {
      status: newStatus,
      timestamp: now,
      operator: operator
    };

    const updates = {
      status: newStatus,
      statusHistory: [...clothes.statusHistory, historyEntry]
    };

    if (newStatus === 'picked') {
      updates.pickedAt = now;
    }

    return DataStore.updateClothes(id, updates);
  }

  function advanceStatus(id) {
    const clothes = DataStore.getClothesById(id);
    if (!clothes) return null;

    const nextStatus = DataStore.getNextStatus(clothes.status);
    if (!nextStatus) return null;

    const success = updateStatus(id, nextStatus);
    return success ? nextStatus : null;
  }

  function advanceByCode(pickupCode) {
    const clothes = DataStore.getClothesByCode(pickupCode);
    if (!clothes) return { success: false, message: '未找到该取衣码对应的衣物' };

    const nextStatus = DataStore.getNextStatus(clothes.status);
    if (!nextStatus) return { success: false, message: '衣物已完成所有流程' };

    const success = updateStatus(clothes.id, nextStatus);
    return success 
      ? { success: true, clothes: { ...clothes, status: nextStatus }, newStatus: nextStatus }
      : { success: false, message: '更新失败' };
  }

  function batchAdvance(ids) {
    let successCount = 0;
    let failCount = 0;

    ids.forEach(id => {
      const result = advanceStatus(id);
      if (result) {
        successCount++;
      } else {
        failCount++;
      }
    });

    return { successCount, failCount };
  }

  function searchByPhone(phone) {
    return DataStore.getClothesByPhone(phone);
  }

  function searchByCode(code) {
    const clothes = DataStore.getClothesByCode(code);
    return clothes ? [clothes] : [];
  }

  function search(query) {
    if (!query) return [];
    
    const byCode = searchByCode(query);
    if (byCode.length > 0) return byCode;

    const byPhone = searchByPhone(query);
    return byPhone;
  }

  function getStatusHistory(id) {
    const clothes = DataStore.getClothesById(id);
    if (!clothes) return [];
    return clothes.statusHistory || [];
  }

  function validateClothesData(data) {
    const errors = [];

    if (!data.type) {
      errors.push('请选择衣物类型');
    }

    if (!data.color || data.color.trim() === '') {
      errors.push('请输入颜色');
    }

    if (!data.quantity || parseInt(data.quantity) < 1) {
      errors.push('数量不能小于1');
    }

    if (!data.phone || data.phone.trim() === '') {
      errors.push('请输入客户电话');
    } else if (!/^1[3-9]\d{9}$/.test(data.phone)) {
      errors.push('请输入正确的手机号码');
    }

    if (!data.pickupDate) {
      errors.push('请选择取衣日期');
    } else {
      const pickupDate = new Date(data.pickupDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (pickupDate < today) {
        errors.push('取衣日期不能早于今天');
      }
    }

    return errors;
  }

  function deleteClothes(id) {
    return DataStore.deleteClothes(id);
  }

  function cleanOldData(days = 30) {
    const all = DataStore.getAllClothes();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    cutoffDate.setHours(0, 0, 0, 0);

    const toKeep = all.filter(item => {
      if (item.status !== 'picked') return true;
      if (!item.pickedAt) return true;
      const pickedDate = new Date(item.pickedAt);
      return pickedDate >= cutoffDate;
    });

    const deletedCount = all.length - toKeep.length;
    DataStore.saveAllClothes(toKeep);
    return deletedCount;
  }

  function getPriceByType(type) {
    const types = DataStore.getClothesTypes();
    const typeInfo = types[type];
    return typeInfo ? typeInfo.price : 0;
  }

  function markAsPaid(id) {
    return DataStore.updateClothes(id, { isPaid: true });
  }

  return {
    createClothes,
    updateStatus,
    advanceStatus,
    advanceByCode,
    batchAdvance,
    searchByPhone,
    searchByCode,
    search,
    getStatusHistory,
    validateClothesData,
    deleteClothes,
    cleanOldData,
    getPriceByType,
    markAsPaid
  };
})();
