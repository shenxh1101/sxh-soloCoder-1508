const App = (function() {
  let currentPage = 'home';
  let currentSearchType = 'phone';
  let batchMode = false;
  let selectedIds = [];
  let currentReceiptClothes = null;
  let draggedItemId = null;

  function init() {
    initNavigation();
    initForms();
    initDefaultValues();
    loadMockDataIfEmpty();
    refreshAll();
    handleHashChange();
    window.addEventListener('hashchange', handleHashChange);
  }

  function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', function(e) {
        e.preventDefault();
        const page = this.getAttribute('data-page');
        navigateTo(page);
      });
    });
  }

  function navigateTo(page) {
    currentPage = page;
    
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.remove('active');
      if (item.getAttribute('data-page') === page) {
        item.classList.add('active');
      }
    });

    document.querySelectorAll('.page').forEach(p => {
      p.classList.remove('active');
    });
    
    const targetPage = document.getElementById('page-' + page);
    if (targetPage) {
      targetPage.classList.add('active');
    }

    window.location.hash = '#page-' + page;

    onPageShow(page);
  }

  function handleHashChange() {
    const hash = window.location.hash;
    if (hash) {
      const page = hash.replace('#page-', '');
      const validPages = ['home', 'register', 'board', 'query', 'report', 'data'];
      if (validPages.includes(page)) {
        navigateTo(page);
      }
    }
  }

  function onPageShow(page) {
    switch(page) {
      case 'home':
        UI.renderStats();
        UI.renderOverdueList();
        break;
      case 'board':
        UI.renderKanban();
        break;
      case 'report':
        loadDailyReport();
        break;
      case 'data':
        UI.renderDataStats();
        break;
    }
  }

  function initForms() {
    const registerForm = document.getElementById('register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', handleRegisterSubmit);
      registerForm.addEventListener('reset', function() {
        setTimeout(() => {
          document.getElementById('clothes-price').value = 0;
          UI.renderReceiptPreview(null);
          currentReceiptClothes = null;
        }, 0);
      });
    }

    const typeSelect = document.getElementById('clothes-type');
    if (typeSelect) {
      typeSelect.addEventListener('change', function() {
        const type = this.value;
        const price = ClothesService.getPriceByType(type);
        document.getElementById('clothes-price').value = price;
        updateReceiptPreview();
      });
    }

    const colorInput = document.getElementById('clothes-color');
    const quantityInput = document.getElementById('clothes-quantity');
    const phoneInput = document.getElementById('customer-phone');
    const pickupDateInput = document.getElementById('pickup-date');

    if (colorInput) colorInput.addEventListener('input', updateReceiptPreview);
    if (quantityInput) quantityInput.addEventListener('input', updateReceiptPreview);
    if (phoneInput) phoneInput.addEventListener('input', updateReceiptPreview);
    if (pickupDateInput) pickupDateInput.addEventListener('input', updateReceiptPreview);

    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
          searchClothes();
        }
      });
    }
  }

  function initDefaultValues() {
    const pickupDateInput = document.getElementById('pickup-date');
    if (pickupDateInput) {
      const date = new Date();
      date.setDate(date.getDate() + 3);
      pickupDateInput.value = DataStore.formatDate(date);
    }

    const reportDateInput = document.getElementById('report-date');
    if (reportDateInput) {
      reportDateInput.value = DataStore.getTodayDate();
    }
  }

  function updateReceiptPreview() {
    const type = document.getElementById('clothes-type').value;
    const color = document.getElementById('clothes-color').value;
    const quantity = parseInt(document.getElementById('clothes-quantity').value) || 1;
    const phone = document.getElementById('customer-phone').value;
    const pickupDate = document.getElementById('pickup-date').value;
    const price = parseFloat(document.getElementById('clothes-price').value) || 0;

    if (!type || !color || !phone || !pickupDate) {
      return;
    }

    const tempClothes = {
      pickupCode: '******',
      type: type,
      color: color,
      quantity: quantity,
      phone: phone,
      pickupDate: pickupDate,
      totalPrice: price * quantity,
      receivedAt: new Date().toISOString()
    };

    UI.renderReceiptPreview(tempClothes);
  }

  function handleRegisterSubmit(e) {
    e.preventDefault();

    const data = {
      type: document.getElementById('clothes-type').value,
      color: document.getElementById('clothes-color').value.trim(),
      quantity: parseInt(document.getElementById('clothes-quantity').value),
      phone: document.getElementById('customer-phone').value.trim(),
      pickupDate: document.getElementById('pickup-date').value,
      isPaid: document.getElementById('is-paid').checked,
      remark: document.getElementById('clothes-remark').value.trim()
    };

    const errors = ClothesService.validateClothesData(data);
    if (errors.length > 0) {
      UI.showToast(errors[0], 'error');
      return;
    }

    const result = ClothesService.createClothes(data);
    if (result) {
      currentReceiptClothes = result;
      UI.renderReceiptPreview(result);
      UI.updatePrintReceipt(result);
      UI.showToast('登记成功！取衣码：' + result.pickupCode, 'success');
      
      document.getElementById('register-form').reset();
      initDefaultValues();
      
      refreshAll();
    } else {
      UI.showToast('登记失败，请重试', 'error');
    }
  }

  function printReceipt() {
    if (!currentReceiptClothes) {
      UI.showToast('请先登记衣物', 'warning');
      return;
    }

    UI.updatePrintReceipt(currentReceiptClothes);
    
    const printArea = document.getElementById('receipt-print-area');
    printArea.style.display = 'block';
    
    window.print();
    
    setTimeout(() => {
      printArea.style.display = 'none';
    }, 100);
  }

  function handleDragStart(e, id) {
    if (batchMode) return;
    
    draggedItemId = id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
    
    const card = e.target.closest('.clothes-card');
    if (card) {
      card.classList.add('dragging');
    }
  }

  function handleDragEnd(e) {
    const card = e.target.closest('.clothes-card');
    if (card) {
      card.classList.remove('dragging');
    }
    
    document.querySelectorAll('.column-content').forEach(col => {
      col.classList.remove('drag-over');
    });
    
    draggedItemId = null;
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    const column = e.currentTarget;
    column.classList.add('drag-over');
  }

  function handleDrop(e, targetStatus) {
    e.preventDefault();
    
    const column = e.currentTarget;
    column.classList.remove('drag-over');
    
    const id = e.dataTransfer.getData('text/plain');
    if (!id) return;

    const clothes = DataStore.getClothesById(id);
    if (!clothes) return;

    if (clothes.status === targetStatus) return;

    const success = ClothesService.updateStatus(id, targetStatus);
    if (success) {
      UI.showToast('状态已更新', 'success');
      refreshAll();
    } else {
      UI.showToast('更新失败', 'error');
    }
  }

  function handleCardClick(e, id) {
    if (batchMode) {
      toggleSelect(id);
    } else {
      showDetail(id);
    }
  }

  function toggleBatchMode() {
    batchMode = !batchMode;
    selectedIds = [];
    window.__batchMode = batchMode;
    window.__selectedIds = selectedIds;

    const btn = document.getElementById('btn-batch-mode');
    const batchActions = document.getElementById('batch-actions');

    if (batchMode) {
      btn.querySelector('span').textContent = '❌ 退出批量';
      batchActions.style.display = 'flex';
    } else {
      btn.querySelector('span').textContent = '☑️ 批量操作';
      batchActions.style.display = 'none';
    }

    UI.renderKanban();
    updateSelectedCount();
  }

  function toggleSelect(id) {
    const index = selectedIds.indexOf(id);
    if (index === -1) {
      selectedIds.push(id);
    } else {
      selectedIds.splice(index, 1);
    }
    window.__selectedIds = selectedIds;
    updateSelectedCount();
  }

  function updateSelectedCount() {
    const countEl = document.getElementById('selected-count');
    if (countEl) {
      countEl.textContent = selectedIds.length;
    }
  }

  function batchAdvance() {
    if (selectedIds.length === 0) {
      UI.showToast('请先选择衣物', 'warning');
      return;
    }

    if (!confirm(`确定要将选中的 ${selectedIds.length} 件衣物推进到下一状态吗？`)) {
      return;
    }

    const result = ClothesService.batchAdvance(selectedIds);
    UI.showToast(`成功推进 ${result.successCount} 件，失败 ${result.failCount} 件`, 
      result.failCount === 0 ? 'success' : 'warning');

    selectedIds = [];
    window.__selectedIds = selectedIds;
    batchMode = false;
    window.__batchMode = false;
    
    document.getElementById('btn-batch-mode').querySelector('span').textContent = '☑️ 批量操作';
    document.getElementById('batch-actions').style.display = 'none';
    
    refreshAll();
  }

  function cancelBatch() {
    batchMode = false;
    selectedIds = [];
    window.__batchMode = false;
    window.__selectedIds = selectedIds;
    
    document.getElementById('btn-batch-mode').querySelector('span').textContent = '☑️ 批量操作';
    document.getElementById('batch-actions').style.display = 'none';
    
    UI.renderKanban();
  }

  function scanAdvance() {
    const codeInput = document.getElementById('scan-code');
    const code = codeInput.value.trim();
    
    if (!code) {
      UI.showToast('请输入取衣码', 'warning');
      return;
    }

    const result = ClothesService.advanceByCode(code);
    if (result.success) {
      const statusName = DataStore.getStatusName(result.newStatus);
      UI.showToast(`${result.clothes.pickupCode} 已推进到「${statusName}」`, 'success');
      codeInput.value = '';
      refreshAll();
    } else {
      UI.showToast(result.message, 'error');
    }
  }

  function switchSearchType(type) {
    currentSearchType = type;
    
    document.querySelectorAll('.search-tab').forEach(tab => {
      tab.classList.remove('active');
      if (tab.getAttribute('data-type') === type) {
        tab.classList.add('active');
      }
    });

    const input = document.getElementById('search-input');
    if (type === 'phone') {
      input.placeholder = '请输入手机号码';
      input.type = 'tel';
    } else {
      input.placeholder = '请输入取衣码';
      input.type = 'text';
    }
  }

  function searchClothes() {
    const keyword = document.getElementById('search-input').value.trim();
    
    if (!keyword) {
      UI.showToast('请输入查询内容', 'warning');
      return;
    }

    let results = [];
    if (currentSearchType === 'phone') {
      results = ClothesService.searchByPhone(keyword);
    } else {
      results = ClothesService.searchByCode(keyword);
    }

    UI.renderSearchResults(results);
  }

  function toggleResultDetail(card, id) {
    const detail = card.querySelector('.result-detail');
    if (detail) {
      detail.classList.toggle('expanded');
    }
  }

  function showDetail(id) {
    const clothes = DataStore.getClothesById(id);
    if (clothes) {
      UI.showDetailModal(clothes);
    }
  }

  function closeModal() {
    UI.closeModal();
  }

  function loadDailyReport() {
    const dateStr = document.getElementById('report-date').value;
    if (!dateStr) return;
    
    UI.renderDailyReport(dateStr);
  }

  function exportExcel() {
    ExcelService.exportToExcel();
  }

  function importExcel(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!confirm('导入数据会添加到现有数据中，确定继续吗？')) {
      event.target.value = '';
      return;
    }

    ExcelService.importFromExcel(file)
      .then(result => {
        UI.showToast(`导入完成：成功 ${result.successCount} 条，失败 ${result.failCount} 条`, 
          result.failCount === 0 ? 'success' : 'warning');
        
        if (result.errors.length > 0 && result.errors.length <= 5) {
          alert('部分数据导入失败：\n' + result.errors.join('\n'));
        } else if (result.errors.length > 5) {
          alert(`共 ${result.errors.length} 条数据导入失败，前5条错误：\n` + 
            result.errors.slice(0, 5).join('\n'));
        }
        
        refreshAll();
      })
      .catch(err => {
        UI.showToast('导入失败：' + err.message, 'error');
      });

    event.target.value = '';
  }

  function downloadTemplate() {
    ExcelService.downloadTemplate();
  }

  function cleanOldData() {
    if (!confirm('确定要清理已取走超过30天的衣物数据吗？此操作不可恢复。')) {
      return;
    }

    const count = ClothesService.cleanOldData(30);
    UI.showToast(`已清理 ${count} 条历史数据`, 'success');
    refreshAll();
  }

  function clearAllData() {
    if (!confirm('确定要清空所有数据吗？此操作不可恢复！')) {
      return;
    }

    if (!confirm('再次确认：真的要清空所有衣物数据吗？')) {
      return;
    }

    DataStore.clearAll();
    UI.showToast('所有数据已清空', 'success');
    refreshAll();
  }

  function refreshAll() {
    UI.renderStats();
    UI.renderOverdueList();
    UI.renderKanban();
    UI.renderDataStats();
  }

  function loadMockDataIfEmpty() {
    const all = DataStore.getAllClothes();
    if (all.length > 0) return;

    const mockData = generateMockData();
    DataStore.saveAllClothes(mockData);
  }

  function generateMockData() {
    const types = ['coat', 'suit', 'dress', 'downcoat', 'shirt', 'pants', 'sweater'];
    const colors = ['黑色', '白色', '藏青色', '灰色', '米色', '红色', '蓝色'];
    const statuses = ['received', 'washing', 'ironing', 'inspection', 'ready', 'picked'];
    const data = [];
    const today = new Date();

    for (let i = 0; i < 15; i++) {
      const type = types[Math.floor(Math.random() * types.length)];
      const typeInfo = DataStore.getClothesTypes()[type];
      const quantity = Math.floor(Math.random() * 3) + 1;
      const price = typeInfo.price;
      const totalPrice = price * quantity;
      const status = statuses[i % statuses.length];
      
      const daysAgo = Math.floor(Math.random() * 10);
      const receivedDate = new Date(today);
      receivedDate.setDate(receivedDate.getDate() - daysAgo);
      
      let pickupDate = new Date(receivedDate);
      pickupDate.setDate(pickupDate.getDate() + 3 + Math.floor(Math.random() * 4));
      
      const phone = '138' + String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
      
      const pickupCode = DataStore.generatePickupCode();
      
      const statusHistory = [];
      const statusList = DataStore.getStatusList();
      const currentStatusIndex = statusList.findIndex(s => s.value === status);
      
      for (let j = 0; j <= currentStatusIndex && j < statusList.length; j++) {
        const statusTime = new Date(receivedDate);
        statusTime.setHours(statusTime.getHours() + j * 4 + Math.floor(Math.random() * 2));
        
        statusHistory.push({
          status: statusList[j].value,
          timestamp: statusTime.toISOString(),
          operator: '店员'
        });
      }

      const isOverdue = status === 'ready' && pickupDate < today;
      
      const clothes = {
        id: 'cl_mock_' + i,
        pickupCode: pickupCode,
        type: type,
        typeName: typeInfo.name,
        color: colors[Math.floor(Math.random() * colors.length)],
        quantity: quantity,
        phone: phone,
        pickupDate: DataStore.formatDate(pickupDate),
        price: price,
        totalPrice: totalPrice,
        status: status,
        statusHistory: statusHistory,
        receivedAt: receivedDate.toISOString(),
        pickedAt: status === 'picked' ? pickupDate.toISOString() : null,
        isPaid: Math.random() > 0.3,
        remark: i % 5 === 0 ? '需特殊处理' : ''
      };

      data.push(clothes);
    }

    return data;
  }

  return {
    init,
    navigateTo,
    printReceipt,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDrop,
    handleCardClick,
    toggleBatchMode,
    toggleSelect,
    batchAdvance,
    cancelBatch,
    scanAdvance,
    switchSearchType,
    searchClothes,
    toggleResultDetail,
    showDetail,
    closeModal,
    loadDailyReport,
    exportExcel,
    importExcel,
    downloadTemplate,
    cleanOldData,
    clearAllData
  };
})();

document.addEventListener('DOMContentLoaded', function() {
  App.init();
});
