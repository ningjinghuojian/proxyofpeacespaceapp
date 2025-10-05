const express = require('express');
const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const fsExtra = require('fs');
const cors = require('cors'); // 引入cors中间件

const app = express();
const port = process.env.PORT || 3000;

// 配置CORS，允许前端来源访问
app.use(cors({
  origin: 'http://127.0.0.1:5500', // 允许的前端域名
  methods: ['GET'], // 允许的HTTP方法
  allowedHeaders: ['Content-Type', 'Authorization'] // 允许的请求头
}));

// 1. 工具函数：确保本地目录存在（递归创建）
const ensureDirExists = (filePath) => {
  const dirName = path.dirname(filePath);
  if (fsExtra.existsSync(dirName)) return;
  
  // 递归创建父目录
  ensureDirExists(dirName);
  fsExtra.mkdirSync(dirName);
};

// 2. 核心配置（与目标仓库结构完全匹配）
const CONFIG = {
  username: 'peacerocket',
  repo: 'PeaceSpace',
  branch: 'main', // 固定分支
  baseUrl: 'https://gitee.com',
  
  // 远程文件路径
  articlesJsonRemotePath: '/data/articles.json', // 远程 articles.json 路径
  videosJsonRemotePath: '/data/videos.json',     // 远程 videos.json 路径
  projectsJsonRemotePath: '/data/projects.json', // 远程 projects.json 路径
  articlesRemoteDir: '/articles', // 远程 MD 文件根目录
  
  // 本地缓存路径
  cacheRoot: './cache', // 本地缓存根目录
  articlesJsonCachePath: path.join('./cache', '/data/articles.json'),
  videosJsonCachePath: path.join('./cache', '/data/videos.json'),
  projectsJsonCachePath: path.join('./cache', '/data/projects.json'),
  articlesCacheDir: path.join('./cache', '/articles') // 本地 MD 文件缓存目录
};

// 3. 工具函数：延迟请求（避免频繁访问 Gitee 服务器）
const delayRequest = (ms = 1500) => new Promise(resolve => setTimeout(resolve, ms));

// 4. 核心函数 1：下载单个文件（支持 JSON 和 MD）
/**
 * @param {string} remoteFilePath 远程文件路径（如 /data/articles.json）
 * @param {boolean} isJson 是否为 JSON 文件（true 时用文本模式避免解析异常）
 * @returns {string|Buffer|null} 文件内容（JSON 返回文本，MD 返回二进制）
 */
const downloadRemoteFile = async (remoteFilePath, isJson = false) => {
  try {
    // 构建 Gitee 原始文件 URL（格式：raw / 分支 / 文件路径）
    const rawFileUrl = `${CONFIG.baseUrl}/${CONFIG.username}/${CONFIG.repo}/raw/${CONFIG.branch}${remoteFilePath}`;
    console.log(`[正在下载] ${rawFileUrl}`);

    const response = await axios.get(rawFileUrl, {
      responseType: isJson ? 'text' : 'arraybuffer', // JSON 用文本，MD 用二进制防编码问题
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });
    
    return response.data;
  } catch (error) {
    console.error(`[下载失败] ${remoteFilePath}：${error.message}`);
    return null;
  }
};

// 5. 核心函数 2：保存文件到本地缓存（保持远程目录结构）
/**
 * @param {string|Buffer} fileContent 文件内容
 * @param {string} localFilePath 本地文件完整路径
 */
const saveToCache = async (fileContent, localFilePath) => {
  try {
    ensureDirExists(localFilePath); // 确保目录存在
    await fs.writeFile(localFilePath, fileContent);
    console.log(`[缓存成功] ${localFilePath}`);
  } catch (error) {
    console.error(`[缓存失败] ${localFilePath}：${error.message}`);
  }
};

// 6. 核心函数 3：从缓存读取文件
/**
 * @param {string} cacheFilePath 缓存文件路径
 * @returns {Promise<string|Buffer|null>} 文件内容
 */
const readFromCache = async (cacheFilePath) => {
  try {
    if (await fs.access(cacheFilePath).then(() => true).catch(() => false)) {
      const content = await fs.readFile(cacheFilePath);
      console.log(`[缓存命中] ${cacheFilePath}`);
      return content;
    }
    console.log(`[缓存未命中] ${cacheFilePath}`);
    return null;
  } catch (error) {
    console.error(`[读取缓存失败] ${cacheFilePath}：${error.message}`);
    return null;
  }
};

// 7. 获取并返回 articles.json 数据
const getArticlesJson = async (req, res) => {
  try {
    // 先尝试从缓存读取
    let content = await readFromCache(CONFIG.articlesJsonCachePath);
    
    // 缓存未命中则从远程下载
    if (!content) {
      content = await downloadRemoteFile(CONFIG.articlesJsonRemotePath, true);
      if (!content) {
        return res.status(500).json({ error: '无法获取 articles.json 内容' });
      }
      // 保存到缓存
      await saveToCache(content, CONFIG.articlesJsonCachePath);
    }
    
    // 解析并返回
    const articles = JSON.parse(content.toString());
    return res.json(articles);
  } catch (error) {
    console.error(`[获取 articles.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 articles 数据失败' });
  }
};

// 8. 获取并返回 videos.json 数据
const getVideosJson = async (req, res) => {
  try {
    // 先尝试从缓存读取
    let content = await readFromCache(CONFIG.videosJsonCachePath);
    
    // 缓存未命中则从远程下载
    if (!content) {
      content = await downloadRemoteFile(CONFIG.videosJsonRemotePath, true);
      if (!content) {
        return res.status(500).json({ error: '无法获取 videos.json 内容' });
      }
      // 保存到缓存
      await saveToCache(content, CONFIG.videosJsonCachePath);
    }
    
    // 解析并返回
    const videos = JSON.parse(content.toString());
    return res.json(videos);
  } catch (error) {
    console.error(`[获取 videos.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 videos 数据失败' });
  }
};

// 9. 获取并返回 projects.json 数据
const getProjectsJson = async (req, res) => {
  try {
    // 先尝试从缓存读取
    let content = await readFromCache(CONFIG.projectsJsonCachePath);
    
    // 缓存未命中则从远程下载
    if (!content) {
      content = await downloadRemoteFile(CONFIG.projectsJsonRemotePath, true);
      if (!content) {
        return res.status(500).json({ error: '无法获取 projects.json 内容' });
      }
      // 保存到缓存
      await saveToCache(content, CONFIG.projectsJsonCachePath);
    }
    
    // 解析并返回
    const projects = JSON.parse(content.toString());
    return res.json(projects);
  } catch (error) {
    console.error(`[获取 projects.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 projects 数据失败' });
  }
};

// 10. 获取并返回指定标题的 MD 文件
const getArticleMdByTitle = async (req, res) => {
  try {
    const { title } = req.query;
    
    if (!title) {
      return res.status(400).json({ error: '标题参数 title 不能为空' });
    }
    
    const sanitizedTitle = title.trim();
    const mdFileName = `${sanitizedTitle}.md`;
    const cacheFilePath = path.join(CONFIG.articlesCacheDir, mdFileName);
    const remoteMdPath = `${CONFIG.articlesRemoteDir}/${mdFileName}`;
    
    // 先尝试从缓存读取
    let content = await readFromCache(cacheFilePath);
    
    // 缓存未命中则从远程下载
    if (!content) {
      content = await downloadRemoteFile(remoteMdPath, false);
      if (!content) {
        return res.status(404).json({ error: `未找到标题为 ${title} 的文章` });
      }
      // 保存到缓存
      await saveToCache(content, cacheFilePath);
    }
    
    // 设置正确的 Content-Type 并返回
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.send(content);
  } catch (error) {
    console.error(`[获取 MD 文件失败]：${error.message}`);
    return res.status(500).json({ error: '获取文章内容失败' });
  }
};

// 配置路由
app.get('/api/data/articles', getArticlesJson);
app.get('/api/data/videos', getVideosJson);
app.get('/api/data/projects', getProjectsJson);
app.get('/api/articles', getArticleMdByTitle);

// 启动服务器
app.listen(port, () => {
  console.log(`服务器已启动，监听端口 ${port}`);
  console.log(`可访问的 API 端点：`);
  console.log(`- GET http://localhost:${port}/api/data/articles`);
  console.log(`- GET http://localhost:${port}/api/data/videos`);
  console.log(`- GET http://localhost:${port}/api/data/projects`);
  console.log(`- GET http://localhost:${port}/api/articles?title=文章标题`);
});
