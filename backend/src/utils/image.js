/**
 * 处理图片URL：将相对路径转为完整URL
 * 如果是完整URL（http/https开头）则不处理
 * 如果是相对路径（/uploads/xxx）则拼上 BASE_URL
 */
function resolveImageUrl(imagePath) {
  if (!imagePath) return imagePath;
  // 已经是完整URL，不处理
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  // 相对路径，拼上 BASE_URL
  const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  return `${baseUrl}${imagePath}`;
}

/**
 * 将完整URL转回相对路径用于存储
 * 如果是 /uploads/ 开头的相对路径，保持不变
 * 如果是包含 /uploads/ 的完整URL，提取相对路径
 * 如果是外部URL，保持不变
 */
function normalizeImagePath(imageUrl) {
  if (!imageUrl) return imageUrl;
  // 已经是相对路径
  if (imageUrl.startsWith('/uploads/')) return imageUrl;
  // 包含 /uploads/ 的完整URL，提取相对路径
  const uploadsIndex = imageUrl.indexOf('/uploads/');
  if (uploadsIndex !== -1) {
    return imageUrl.substring(uploadsIndex);
  }
  // 外部URL，保持不变
  return imageUrl;
}

/**
 * 批量处理记录中的图片字段
 */
function resolveProductImages(products) {
  if (!Array.isArray(products)) return products;
  return products.map(p => ({
    ...p,
    image: resolveImageUrl(p.image)
  }));
}

function resolveCategoryIcons(categories) {
  if (!Array.isArray(categories)) return categories;
  return categories.map(c => ({
    ...c,
    icon: resolveImageUrl(c.icon)
  }));
}

module.exports = { resolveImageUrl, normalizeImagePath, resolveProductImages, resolveCategoryIcons };
