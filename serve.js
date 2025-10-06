const express = require('express');
const axios = require('axios');
const path = require('path');
const cors = require('cors');

const app = express();
const port = process.env.PORT || 3000;

// 配置CORS
app.use(cors({
  origin: '*',
  methods: ['GET'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 核心配置
const CONFIG = {
  username: 'peacerocket',
  repo: 'PeaceSpace',
  branch: 'main',
  baseUrl: 'https://gitee.com',
  
  // 远程文件路径
  articlesJsonRemotePath: '/data/articles.json',
  videosJsonRemotePath: '/data/videos.json',
  projectsJsonRemotePath: '/data/projects.json',
  articlesRemoteDir: '/articles'
};

// 延迟请求工具函数
const delayRequest = (ms = 1500) => new Promise(resolve => setTimeout(resolve, ms));

// 下载单个文件
const downloadRemoteFile = async (remoteFilePath, isJson = false) => {
  try {
    const rawFileUrl = `${CONFIG.baseUrl}/${CONFIG.username}/${CONFIG.repo}/raw/${CONFIG.branch}${remoteFilePath}`;
    console.log(`[正在下载] ${rawFileUrl}`);

    const response = await axios.get(rawFileUrl, {
      responseType: isJson ? 'text' : 'arraybuffer',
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

// 获取 articles.json 数据
const getArticlesJson = async (req, res) => {
  try {
    // 直接从远程下载
    const content = await downloadRemoteFile(CONFIG.articlesJsonRemotePath, true);
    if (!content) {
      return res.status(500).json({ error: '无法获取 articles.json 内容' });
    }
    
    const articles = JSON.parse(content.toString());
    return res.json(articles);
  } catch (error) {
    console.error(`[获取 articles.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 articles 数据失败' });
  }
};

// 获取 videos.json 数据
const getVideosJson = async (req, res) => {
  try {
    // 直接从远程下载
    const content = await downloadRemoteFile(CONFIG.videosJsonRemotePath, true);
    if (!content) {
      return res.status(500).json({ error: '无法获取 videos.json 内容' });
    }
    
    const videos = JSON.parse(content.toString());
    return res.json(videos);
  } catch (error) {
    console.error(`[获取 videos.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 videos 数据失败' });
  }
};

// 获取 projects.json 数据
const getProjectsJson = async (req, res) => {
  try {
    // 直接从远程下载
    const content = await downloadRemoteFile(CONFIG.projectsJsonRemotePath, true);
    if (!content) {
      return res.status(500).json({ error: '无法获取 projects.json 内容' });
    }
    
    const projects = JSON.parse(content.toString());
    return res.json(projects);
  } catch (error) {
    console.error(`[获取 projects.json 失败]：${error.message}`);
    return res.status(500).json({ error: '获取 projects 数据失败' });
  }
};

// 获取指定标题的 MD 文件
const getArticleMdByTitle = async (req, res) => {
  try {
    const { title } = req.query;
    
    if (!title) {
      return res.status(400).json({ error: '标题参数 title 不能为空' });
    }
    
    const sanitizedTitle = title.trim();
    const mdFileName = `${sanitizedTitle}.md`;
    const remoteMdPath = `${CONFIG.articlesRemoteDir}/${mdFileName}`;
    
    // 直接从远程下载
    const content = await downloadRemoteFile(remoteMdPath, false);
    if (!content) {
      return res.status(404).json({ error: `未找到标题为 ${title} 的文章` });
    }
    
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
