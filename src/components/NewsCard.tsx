import Image from 'next/image';

interface NewsItem {
  title: string;
  summary_refined: string;
  source: string;
  url: string;
  image_url_refined: string;
  commentary_refined: string;
  hotness?: string | number;
}

interface NewsCardProps {
  item: NewsItem;
}

const NewsCard: React.FC<NewsCardProps> = ({ item }) => {
  return (
    <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300 ease-in-out transform hover:-translate-y-1 flex flex-col h-full break-inside-avoid mb-4">
      <div className="relative w-full h-40 mb-3 rounded overflow-hidden">
        <Image 
          src={item.image_url_refined.startsWith('http') ? item.image_url_refined : `/${item.image_url_refined}`} 
          alt={item.title}
          layout="fill"
          objectFit="cover"
          onError={(e) => { (e.target as HTMLImageElement).src = '/images/placeholder_news.svg'; }}
        />
      </div>
      <h2 className="text-lg font-semibold text-amber-800 mb-1 leading-tight break-words">{item.title}</h2>
      <p className="text-sm text-gray-700 mb-2 flex-grow break-words">{item.summary_refined}</p>
      <p className="text-xs text-amber-600 italic mb-3 break-words">“{item.commentary_refined}”</p>
      <div className="mt-auto pt-2 border-t border-amber-100">
        <span className="text-xs text-gray-500">来源: {item.source}</span>
        {item.hotness && <span className="text-xs text-red-500 ml-2">热度: {item.hotness}</span>}
        <a 
          href={item.url} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="text-xs text-blue-600 hover:text-blue-800 float-right"
        >
          查看详情
        </a>
      </div>
    </div>
  );
};

export default NewsCard;

