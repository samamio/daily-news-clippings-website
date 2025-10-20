"use client";

import { useEffect, useState } from 'react';
import NewsCard from '@/components/NewsCard';
import PayNowButton from '@/components/PayNowButton';
import Head from 'next/head';

interface NewsItem {
  title: string;
  summary_refined: string;
  source: string;
  url: string;
  image_url_refined: string;
  commentary_refined: string;
  hotness?: string | number;
}

const HomePage = () => {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Function to format date to YYYY-MM-DD
  const formatDate = (date: Date): string => {
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    // Set initial date to today or the date for which we have sample data
    const initialDate = new Date(); // Today's date
    // For testing with available data, we can hardcode or dynamically find the latest available data.
    // Let's use 2025-05-08 for now as we have data for it.
    const fixedTestDate = "2025-05-08";
    setSelectedDate(fixedTestDate);
  }, []);

  useEffect(() => {
    if (!selectedDate) return;

    const fetchNews = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/data/news_${selectedDate}.json`);
        if (!response.ok) {
          if (response.status === 404) {
            setNews([]);
            setError(`暂无${selectedDate}的新闻数据。`);
          } else {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
        } else {
          const data: NewsItem[] = await response.json();
          setNews(data);
        }
      } catch (e: any) {
        console.error("Failed to fetch news:", e);
        setError("获取新闻数据失败，请稍后再试。");
        setNews([]);
      }
      setLoading(false);
    };

    fetchNews();
  }, [selectedDate]);

  const handleDateChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedDate(event.target.value);
  };
  
  // Get today's date for the max attribute of the date input
  const todayForMaxDate = formatDate(new Date());

  return (
    <>
      <Head>
        <title>每日文娱速递</title>
        <meta name="description" content="每日中国大陆热点文娱新闻剪报" />
      </Head>
      <div className="min-h-screen bg-amber-50/50 text-gray-800 py-8 px-4 sm:px-6 lg:px-8">
        <header className="text-center mb-10">
          <h1 className="text-4xl font-bold text-amber-700 tracking-tight">每日文娱速递</h1>
          <p className="text-lg text-gray-600 mt-2">您身边的文娱热点剪报站</p>
        </header>

        <div className="max-w-md mx-auto mb-8 bg-white p-4 rounded-lg shadow">
          <label htmlFor="date-picker" className="block text-sm font-medium text-gray-700 mb-1">选择日期:</label>
          <input 
            type="date" 
            id="date-picker" 
            value={selectedDate}
            onChange={handleDateChange}
            max={todayForMaxDate} // Prevent selecting future dates
            className="w-full p-2 border border-gray-300 rounded-md shadow-sm focus:ring-amber-500 focus:border-amber-500"
          />
        </div>

        <div className="max-w-md mx-auto mb-8">
          <PayNowButton />
          <p className="text-xs text-gray-500 mt-2 text-center">演示入口：跳转到新的支付引导页</p>
        </div>

        {loading && <p className="text-center text-gray-600">正在加载新闻...</p>}
        {error && <p className="text-center text-red-500 bg-red-100 p-3 rounded-md">{error}</p>}
        
        {!loading && !error && news.length === 0 && selectedDate && (
          <p className="text-center text-gray-500 bg-yellow-100 p-3 rounded-md">暂无 {selectedDate} 的文娱新闻。</p>
        )}

        {!loading && news.length > 0 && (
          <div className="max-w-6xl mx-auto columns-1 md:columns-2 lg:columns-3 gap-4">
            {news.map((item, index) => (
              <NewsCard key={`${selectedDate}-${item.title}-${index}`} item={item} />
            ))}
          </div>
        )}

        <footer className="text-center mt-12 py-6 border-t border-gray-200">
          <p className="text-sm text-gray-500">© {new Date().getFullYear()} 每日文娱速递. </p>
          <p className="text-xs text-gray-400 mt-1">数据来源: 微博热搜 (通过天行数据API)</p>
        </footer>
      </div>
    </>
  );
};

export default HomePage;

