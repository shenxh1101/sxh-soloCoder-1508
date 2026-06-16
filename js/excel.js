const ExcelService = (function() {

  function exportToExcel() {
    const allClothes = DataStore.getAllClothes();
    const types = DataStore.getClothesTypes();
    const statusList = DataStore.getStatusList();

    if (allClothes.length === 0) {
      UI.showToast('暂无数据可导出', 'warning');
      return;
    }

    const exportData = allClothes.map(item => {
      const typeInfo = types[item.type] || { name: item.type };
      const statusInfo = statusList.find(s => s.value === item.status);
      const statusName = statusInfo ? statusInfo.name : item.status;
      const isOverdue = item.status === 'ready' && DataStore.getOverdueDays(item.pickupDate) > 0;
      const overdueDays = DataStore.getOverdueDays(item.pickupDate);

      return {
        '取衣码': item.pickupCode,
        '衣物类型': typeInfo.name,
        '颜色': item.color,
        '数量': item.quantity,
        '单价(元)': item.price,
        '总价(元)': item.totalPrice,
        '客户电话': item.phone,
        '收衣时间': item.receivedAt ? DataStore.formatDateTime(item.receivedAt) : '',
        '取衣日期': item.pickupDate,
        '当前状态': statusName,
        '已付款': item.isPaid ? '是' : '否',
        '是否逾期': isOverdue ? '是' : '否',
        '逾期天数': isOverdue ? overdueDays : 0,
        '取走时间': item.pickedAt ? DataStore.formatDateTime(item.pickedAt) : '',
        '备注': item.remark || ''
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '衣物清单');

    const today = DataStore.getTodayDate();
    const fileName = `干洗店衣物清单_${today}.xlsx`;

    XLSX.writeFile(workbook, fileName);
    UI.showToast('导出成功', 'success');
  }

  function importFromExcel(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = function(e) {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet);

          if (jsonData.length === 0) {
            reject(new Error('Excel文件中没有数据'));
            return;
          }

          const result = processImportedData(jsonData);
          resolve(result);
        } catch (err) {
          reject(err);
        }
      };

      reader.onerror = function() {
        reject(new Error('读取文件失败'));
      };

      reader.readAsArrayBuffer(file);
    });
  }

  function processImportedData(data) {
    const types = DataStore.getClothesTypes();
    const typeNamesMap = {};
    Object.keys(types).forEach(key => {
      typeNamesMap[types[key].name] = key;
    });

    const statusList = DataStore.getStatusList();
    const statusNamesMap = {};
    statusList.forEach(s => {
      statusNamesMap[s.name] = s.value;
    });

    let successCount = 0;
    let failCount = 0;
    const errors = [];
    const all = DataStore.getAllClothes();

    data.forEach((row, index) => {
      try {
        const rowNum = index + 2;
        
        const typeName = row['衣物类型'] || '';
        const typeKey = typeNamesMap[typeName] || 'coat';
        const typeInfo = types[typeKey] || { name: typeName, price: 0 };

        const quantity = parseInt(row['数量']) || 1;
        const price = parseFloat(row['单价(元)']) || typeInfo.price;
        const totalPrice = price * quantity;

        const statusName = row['当前状态'] || '收衣';
        const statusValue = statusNamesMap[statusName] || 'received';

        const pickupCode = row['取衣码'] || DataStore.generatePickupCode();
        
        const existing = all.find(item => item.pickupCode === pickupCode.toUpperCase());
        if (existing) {
          failCount++;
          errors.push(`第${rowNum}行：取衣码 ${pickupCode} 已存在`);
          return;
        }

        const phone = String(row['客户电话'] || '');
        
        let pickupDate = row['取衣日期'];
        if (pickupDate) {
          if (typeof pickupDate === 'number') {
            const date = new Date((pickupDate - 25569) * 86400 * 1000);
            pickupDate = DataStore.formatDate(date);
          } else {
            pickupDate = String(pickupDate).substring(0, 10);
          }
        } else {
          const date = new Date();
          date.setDate(date.getDate() + 3);
          pickupDate = DataStore.formatDate(date);
        }

        const isPaid = row['已付款'] === '是' || row['已付款'] === true;

        const now = new Date().toISOString();
        const receivedAt = row['收衣时间'] ? parseDateTime(row['收衣时间']) : now;
        const pickedAt = row['取走时间'] ? parseDateTime(row['取走时间']) : null;

        const clothesItem = {
          id: DataStore.generateId(),
          pickupCode: pickupCode.toUpperCase(),
          type: typeKey,
          typeName: typeInfo.name,
          color: String(row['颜色'] || '未知'),
          quantity: quantity,
          phone: phone,
          pickupDate: pickupDate,
          price: price,
          totalPrice: totalPrice,
          status: statusValue,
          statusHistory: [
            {
              status: statusValue,
              timestamp: receivedAt,
              operator: '导入'
            }
          ],
          receivedAt: receivedAt,
          pickedAt: pickedAt,
          isPaid: isPaid,
          remark: String(row['备注'] || '')
        };

        all.push(clothesItem);
        successCount++;
      } catch (err) {
        failCount++;
        errors.push(`第${index + 2}行：${err.message}`);
      }
    });

    DataStore.saveAllClothes(all);

    return {
      successCount,
      failCount,
      errors
    };
  }

  function parseDateTime(value) {
    if (!value) return null;
    
    if (typeof value === 'number') {
      return new Date((value - 25569) * 86400 * 1000).toISOString();
    }
    
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return new Date().toISOString();
    }
    return date.toISOString();
  }

  function downloadTemplate() {
    const templateData = [
      {
        '取衣码': 'ABC123',
        '衣物类型': '外套',
        '颜色': '黑色',
        '数量': 1,
        '单价(元)': 35,
        '总价(元)': 35,
        '客户电话': '13800138000',
        '收衣时间': '2024-01-15 10:30',
        '取衣日期': '2024-01-18',
        '当前状态': '收衣',
        '已付款': '否',
        '备注': '需特殊处理'
      },
      {
        '取衣码': 'DEF456',
        '衣物类型': '西服',
        '颜色': '藏青色',
        '数量': 2,
        '单价(元)': 50,
        '总价(元)': 100,
        '客户电话': '13900139000',
        '收衣时间': '2024-01-15 11:00',
        '取衣日期': '2024-01-20',
        '当前状态': '洗涤',
        '已付款': '是',
        '备注': ''
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, '导入模板');

    XLSX.writeFile(workbook, '干洗店衣物导入模板.xlsx');
    UI.showToast('模板下载成功', 'success');
  }

  return {
    exportToExcel,
    importFromExcel,
    downloadTemplate
  };
})();
