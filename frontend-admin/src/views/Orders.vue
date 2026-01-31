<template>
  <div class="orders-page">
    <el-card>
      <template #header>
        <div class="card-header">
          <span>订单列表</span>
          <div>
            <el-select v-model="status" placeholder="订单状态" style="width: 120px; margin-right: 10px;" @change="loadOrders">
              <el-option label="全部" value="all" />
              <el-option label="待支付" value="pending" />
              <el-option label="待制作" value="paid" />
              <el-option label="制作中" value="making" />
              <el-option label="待取餐" value="ready" />
              <el-option label="已完成" value="completed" />
              <el-option label="已取消" value="cancelled" />
            </el-select>
          </div>
        </div>
      </template>

      <el-table :data="orders" v-loading="loading" style="width: 100%">
        <el-table-column prop="order_no" label="订单号" width="180" />
        <el-table-column prop="nickname" label="用户" width="120" />
        <el-table-column prop="items" label="商品" min-width="200">
          <template #default="{ row }">
            <div class="order-items">
              <span v-for="item in row.items" :key="item.id" class="item-tag">
                {{ item.product_name }} x{{ item.quantity }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="total_amount" label="金额" width="100">
          <template #default="{ row }">
            ¥{{ row.total_amount }}
          </template>
        </el-table-column>
        <el-table-column prop="pickup_code" label="取餐码" width="100" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="created_at" label="下单时间" width="160">
          <template #default="{ row }">
            <span class="time-text">{{ formatTime(row.created_at) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <div class="table-actions">
              <el-button
                v-if="row.status === 'paid'"
                text type="primary"
                @click="updateStatus(row, 'making')"
              >开始制作</el-button>
              <el-button
                v-if="row.status === 'making'"
                text type="success"
                @click="updateStatus(row, 'ready')"
              >制作完成</el-button>
              <el-button
                v-if="row.status === 'ready'"
                text type="success"
                @click="updateStatus(row, 'completed')"
              >确认取餐</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        class="pagination"
        v-model:current-page="page"
        :page-size="10"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="loadOrders"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../api'

const loading = ref(false)
const orders = ref([])
const page = ref(1)
const total = ref(0)
const status = ref('all')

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
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

const loadOrders = async () => {
  loading.value = true
  try {
    const res = await api.get(`/orders/admin/all?status=${status.value}&page=${page.value}&limit=10`)
    orders.value = res.data.list
    total.value = res.data.total
  } catch (error) {
    console.error('加载订单失败:', error)
  } finally {
    loading.value = false
  }
}

const updateStatus = async (row, newStatus) => {
  try {
    await api.put(`/orders/${row.id}/status`, { status: newStatus })
    ElMessage.success('状态更新成功')
    loadOrders()
  } catch (error) {
    console.error('更新状态失败:', error)
  }
}

onMounted(() => {
  loadOrders()
})
</script>

<style scoped>
.orders-page {
  padding: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.order-items {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.item-tag {
  background: #f0f0f0;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.table-actions {
  display: flex;
  flex-wrap: nowrap;
  gap: 4px;
}

.time-text {
  white-space: nowrap;
}

.pagination {
  margin-top: 20px;
  justify-content: flex-end;
}
</style>
