// 常用币种列表
const COMMON_COINS = [
  { symbol: 'bitcoin', name: 'Bitcoin' },
  { symbol: 'ethereum', name: 'Ethereum' },
  { symbol: 'solana', name: 'Solana' },
  { symbol: 'cardano', name: 'Cardano' },
  { symbol: 'polkadot', name: 'Polkadot' },
  { symbol: 'chainlink', name: 'Chainlink' },
  { symbol: 'litecoin', name: 'Litecoin' },
  { symbol: 'stellar', name: 'Stellar' },
  { symbol: 'uniswap', name: 'Uniswap' },
  { symbol: 'dogecoin', name: 'Dogecoin' }
];

let currentConfig = null;

// 初始化popup
document.addEventListener('DOMContentLoaded', async () => {
  await loadConfig();
  setupEventListeners();
  updateUI();
  
  // 建立与background的连接
  const port = chrome.runtime.connect({ name: 'popup' });
  
  // 连接断开时的处理
  port.onDisconnect.addListener(() => {
    console.log('与background的连接已断开');
  });
});

// 加载配置
async function loadConfig() {
  try {
    const result = await chrome.runtime.sendMessage({ action: 'getConfig' });
    currentConfig = result.config || {
      coins: [],
      checkInterval: 60,
      enabled: true
    };
  } catch (error) {
    console.error('加载配置失败：', error);
    currentConfig = {
      coins: [],
      checkInterval: 60,
      enabled: true
    };
  }
}

// 设置事件监听器
function setupEventListeners() {
  // 检查间隔输入
  document.getElementById('checkInterval').addEventListener('change', (e) => {
    currentConfig.checkInterval = parseInt(e.target.value);
  });
  
  // 添加币种按钮
  document.getElementById('addCoinBtn').addEventListener('click', addCoin);
  
  // 保存按钮
  document.getElementById('saveBtn').addEventListener('click', saveConfig);
  
  // 一键检测按钮
  document.getElementById('systemCheckBtn').addEventListener('click', runSystemCheck);
}

// 更新UI
function updateUI() {
  // 更新检查间隔
  document.getElementById('checkInterval').value = currentConfig.checkInterval;
  
  // 更新币种列表
  updateCoinsList();
  
  // 更新当前价格
  updateCurrentPrices();
  
  // 更新最后检查时间
  updateLastCheckTime();
}

// 更新币种列表
function updateCoinsList() {
  const container = document.getElementById('coinsContainer');
  container.innerHTML = '';
  
  currentConfig.coins.forEach((coin, index) => {
    const coinItem = createCoinItem(coin, index);
    container.appendChild(coinItem);
  });
}

// 创建币种项
function createCoinItem(coin, index) {
  const div = document.createElement('div');
  div.className = 'coin-item';
  
  // 币种开关
  const toggleSwitch = document.createElement('div');
  toggleSwitch.className = 'toggle-switch';
  if (coin.enabled !== false) { // 默认启用
    toggleSwitch.classList.add('active');
  }
  toggleSwitch.onclick = () => toggleCoin(index);
  
  // 币种选择
  const symbolSelect = document.createElement('select');
  symbolSelect.className = 'coin-symbol';
  COMMON_COINS.forEach(commonCoin => {
    const option = document.createElement('option');
    option.value = commonCoin.symbol;
    option.textContent = commonCoin.name;
    if (commonCoin.symbol === coin.symbol) {
      option.selected = true;
    }
    symbolSelect.appendChild(option);
  });
  
  // 目标价格输入
  const priceInput = document.createElement('input');
  priceInput.type = 'number';
  priceInput.step = '0.01';
  priceInput.placeholder = '目标价格';
  priceInput.value = coin.targetPrice;
  priceInput.className = 'coin-price';
  
  // 删除按钮
  const removeBtn = document.createElement('button');
  removeBtn.className = 'remove-btn';
  removeBtn.textContent = '删除';
  removeBtn.onclick = () => removeCoin(index);
  
  div.appendChild(toggleSwitch);
  div.appendChild(symbolSelect);
  div.appendChild(priceInput);
  div.appendChild(removeBtn);
  
  // 添加事件监听器
  symbolSelect.addEventListener('change', (e) => {
    const selectedCoin = COMMON_COINS.find(c => c.symbol === e.target.value);
    currentConfig.coins[index].symbol = e.target.value;
    currentConfig.coins[index].name = selectedCoin.name;
  });
  
  priceInput.addEventListener('change', (e) => {
    currentConfig.coins[index].targetPrice = parseFloat(e.target.value);
  });
  
  return div;
}

// 切换币种监控状态
function toggleCoin(index) {
  const coin = currentConfig.coins[index];
  coin.enabled = !coin.enabled;
  
  // 更新UI
  const coinItems = document.querySelectorAll('.coin-item');
  const toggleSwitch = coinItems[index].querySelector('.toggle-switch');
  
  if (coin.enabled) {
    toggleSwitch.classList.add('active');
  } else {
    toggleSwitch.classList.remove('active');
  }
}

// 添加币种
function addCoin() {
  currentConfig.coins.push({
    symbol: 'bitcoin',
    targetPrice: 1000,
    name: 'Bitcoin',
    enabled: true
  });
  updateCoinsList();
}

// 删除币种
function removeCoin(index) {
  currentConfig.coins.splice(index, 1);
  updateCoinsList();
}

// 保存配置
async function saveConfig() {
  try {
    await chrome.runtime.sendMessage({
      action: 'saveConfig',
      config: currentConfig
    });
    
    // 显示保存成功提示
    const saveBtn = document.getElementById('saveBtn');
    const originalText = saveBtn.textContent;
    saveBtn.textContent = '已保存';
    saveBtn.style.background = '#27ae60';
    
    setTimeout(() => {
      saveBtn.textContent = originalText;
      saveBtn.style.background = '';
    }, 1000);
    
  } catch (error) {
    console.error('保存配置失败：', error);
    alert('保存失败，请重试');
  }
}

// 更新当前价格显示
async function updateCurrentPrices() {
  const container = document.getElementById('currentPrices');
  
  try {
    const result = await chrome.runtime.sendMessage({ action: 'getConfig' });
    const currentPrices = result.currentPrices;
    const lastError = result.lastError;
    
    // 如果有错误信息，显示错误
    if (lastError) {
      const errorTime = new Date(lastError.timestamp).toLocaleString('zh-CN');
      container.innerHTML = `
        <div style="text-align: center; color: #e74c3c; font-size: 11px; margin-bottom: 8px;">
          <div>⚠️ 价格检查失败</div>
          <div style="font-size: 9px; margin-top: 3px;">${errorTime}</div>
          <div style="font-size: 9px; margin-top: 1px;">${lastError.message}</div>
        </div>
      `;
      return;
    }
    
    if (currentPrices && currentConfig.coins.length > 0) {
      container.innerHTML = '';
      
      currentConfig.coins.forEach(coin => {
        const price = currentPrices[coin.symbol]?.usd;
        if (price) {
          const priceDiv = document.createElement('div');
          priceDiv.className = 'price-display';
          
          // 显示币种状态图标
          const statusIcon = coin.enabled !== false ? '🟢' : '🔴';
          
          priceDiv.innerHTML = `
            <span>${statusIcon} ${coin.name}</span>
            <span class="price-value">$${price.toFixed(2)}</span>
          `;
          container.appendChild(priceDiv);
        }
      });
    } else {
      container.innerHTML = '<p style="text-align: center; color: #7f8c8d; font-size: 11px;">暂无价格数据</p>';
    }
  } catch (error) {
    container.innerHTML = '<p style="text-align: center; color: #e74c3c; font-size: 11px;">加载价格失败</p>';
  }
}

// 更新最后检查时间
async function updateLastCheckTime() {
  const lastCheckElement = document.getElementById('lastCheck');
  
  try {
    const result = await chrome.runtime.sendMessage({ action: 'getConfig' });
    const lastCheck = result.lastCheck;
    
    if (lastCheck) {
      const date = new Date(lastCheck);
      const timeString = date.toLocaleString('zh-CN');
      lastCheckElement.textContent = `最后检查: ${timeString}`;
    } else {
      lastCheckElement.textContent = '尚未检查';
    }
  } catch (error) {
    lastCheckElement.textContent = '无法获取检查时间';
  }
}

// 一键系统检测
async function runSystemCheck() {
  try {
    const checkBtn = document.getElementById('systemCheckBtn');
    checkBtn.textContent = '检测中...';
    checkBtn.disabled = true;
    
    const result = await chrome.runtime.sendMessage({ action: 'systemCheck' });
    
    if (result.success) {
      const results = result.results;
      let report = '=== 系统检测报告 ===\n\n';
      
      // 添加检测结果
      report += `${results.details.notification}\n`;
      report += `${results.details.api}\n`;
      report += `${results.details.serviceWorker}\n`;
      report += `${results.details.alarms}\n`;
      report += `${results.details.config}\n`;
      
      // 添加总结
      const successCount = Object.values(results).filter(v => v === true).length;
      const totalCount = 5;
      
      report += `\n=== 总结 ===\n`;
      report += `检测项目: ${totalCount}项\n`;
      report += `正常项目: ${successCount}项\n`;
      report += `异常项目: ${totalCount - successCount}项\n`;
      
      if (successCount === totalCount) {
        report += `\n🎉 所有功能正常，价格监控已就绪！`;
      } else {
        report += `\n⚠️ 部分功能异常，请检查相关设置。`;
      }
      
      alert(report);
    } else {
      alert('❌ 系统检测失败：' + (result.error || '未知错误'));
    }
    
    checkBtn.textContent = '🔍 检测';
    checkBtn.disabled = false;
    
  } catch (error) {
    console.error('系统检测失败：', error);
    alert('❌ 系统检测失败：' + error.message);
    
    const checkBtn = document.getElementById('systemCheckBtn');
    checkBtn.textContent = '🔍 检测';
    checkBtn.disabled = false;
  }
} 