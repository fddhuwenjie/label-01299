<template>
  <div class="dashboard">
    <!-- 统计卡片 -->
    <el-row :gutter="20" class="stat-cards">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #409EFF;">
            <el-icon><ShoppingCart /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.todayOrders }}</div>
            <div class="stat-label">今日订单</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #67C23A;">
            <el-icon><Money /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">¥{{ stats.todayRevenue }}</div>
            <div class="stat-label">今日营收</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #E6A23C;">
            <el-icon><User /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalUsers }}</div>
            <div class="stat-label">用户总数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-icon" style="background: #F56C6C;">
            <el-icon><Goods /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.totalProducts }}</div>
            <div class="stat-label">商品总数</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 待处理订单 & 热销商品 -->
    <el-row :gutter="20">
      <el-col :span="16">
        <el-card class="data-card">
          <template #header>
            <div class="card-header">
              <span>待处理订单</span>
              <el-button text type="primary" @click="$router.push('/orders')">查看全部</el-button>
            </div>
          </template>
          <div class="card-body">
            <div class="order-list" v-if="pendingOrders.length">
              <div class="order-item" v-for="order in pendingOrders" :key="order.id">
                <div class="order-main">
                  <div class="order-info">
                    <span class="order-no">{{ order.order_no }}</span>
                    <el-tag size="small" :type="getStatusType(order.status)">
                      {{ getStatusText(order.status) }}
                    </el-tag>
                  </div>
                  <div class="order-detail">
                    <span class="user">{{ order.nickname || '匿名用户' }}</span>
                    <span class="time">{{ formatTime(order.created_at) }}</span>
                  </div>
                </div>
                <div class="order-amount">¥{{ order.total_amount }}</div>
              </div>
            </div>
            <div class="empty-state" v-else>
              <el-icon><Document /></el-icon>
              <span>暂无订单</span>
            </div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card class="data-card">
          <template #header>
            <span>热销商品</span>
          </template>
          <div class="card-body">
            <div class="hot-products">
              <div class="hot-item" v-for="(item, index) in hotProducts" :key="item.id">
                <span class="rank" :class="'rank-' + (index + 1)">{{ index + 1 }}</span>
                <span class="name">{{ item.name }}</span>
                <span class="sales">{{ item.sales }}杯</span>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Document } from '@element-plus/icons-vue'
import api from '../api'

const stats = ref({
  todayOrders: 0,
  todayRevenue: '0.00',
  totalUsers: 0,
  totalProducts: 0
})

const pendingOrders = ref([])
const hotProducts = ref([])

const getStatusType = (status) => {
  const types = {
    pending: 'danger',
    paid: 'warning',
    making: 'primary',
    ready: 'success',
    completed: 'info',
    cancelled: 'info'
  }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = {
    pending: '待支付',
    paid: '待制作',
    making: '制作中',
    ready: '待取餐',
    completed: '已完成',
    cancelled: '已取消'
  }
  return texts[status] || status
}

// 格式化时间
const formatTime = (dateStr) => {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hours}:${minutes}`
}

const loadData = async () => {
  try {
    // 加载订单
    const ordersRes = await api.get('/orders/admin/all?limit=5')
    pendingOrders.value = ordersRes.data.list
    stats.value.todayOrders = ordersRes.data.total

    // 加载商品
    const productsRes = await api.get('/products?limit=5')
    hotProducts.value = productsRes.data.list
    stats.value.totalProducts = productsRes.data.total

    // 加载用户
    const usersRes = await api.get('/users/admin/all?limit=1')
    stats.value.totalUsers = usersRes.data.total

    // 计算营收
    const revenue = pendingOrders.value
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + parseFloat(o.total_amount), 0)
    stats.value.todayRevenue = revenue.toFixed(2)
  } catch (error) {
    console.error('加载数据失败:', error)
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.dashboard {
  padding: 0;
}

.stat-cards {
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  align-items: center;
}

.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  padding: 20px;
}

.stat-icon {
  width: 64px;
  height: 64px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
}

.stat-icon .el-icon {
  font-size: 28px;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 4px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.data-card {
  height: 400px;
  display: flex;
  flex-direction: column;
}

.data-card :deep(.el-card__body) {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.card-body {
  flex: 1;
  overflow: auto;
}

/* 订单列表样式 */
.order-list {
  padding: 0;
}

.order-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 0;
  border-bottom: 1px solid #f0f0f0;
}

.order-item:last-child {
  border-bottom: none;
}

.order-main {
  flex: 1;
  min-width: 0;
}

.order-info {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
}

.order-no {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.order-detail {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.order-amount {
  font-size: 16px;
  font-weight: 600;
  color: #F56C6C;
  margin-left: 16px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #c0c4cc;
}

.empty-state .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.empty-state span {
  font-size: 14px;
}

.hot-products {
  padding: 0;
}

.hot-item {
  display: flex;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #f0f0f0;
}

.hot-item:last-child {
  border-bottom: none;
}

.rank {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: bold;
  margin-right: 12px;
}

.rank-1 { background: #FFD700; color: #fff; }
.rank-2 { background: #C0C0C0; color: #fff; }
.rank-3 { background: #CD7F32; color: #fff; }

.name {
  flex: 1;
  font-size: 14px;
  color: #333;
}

.sales {
  font-size: 14px;
  color: #999;
}
</style>
