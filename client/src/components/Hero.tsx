import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Hero() {
  const { searchQuery, setSearchQuery } = useApp();
  return (
    <section className="bg-gradient-to-br from-primary-700 via-primary-800 to-primary-900 text-white">
      <div className="max-w-4xl mx-auto px-4 py-14 md:py-20 text-center">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">What's on in Seattle</h1>
        <p className="text-lg md:text-xl text-primary-100 mb-8">Find an event, say you're going, or list your own.</p>
        <form role="search" className="relative max-w-2xl mx-auto"
          onSubmit={e => { e.preventDefault(); document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' }); }}>
          <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} aria-label="Search events"
            placeholder="Try a neighborhood, venue or kind of event"
            className="w-full pl-6 pr-16 py-4 rounded-full text-gray-900 text-base sm:text-lg shadow-xl focus:outline-none focus:ring-4 focus:ring-primary-300" />
          <button aria-label="Show results" className="absolute right-2 top-1/2 -translate-y-1/2 bg-primary-600 hover:bg-primary-700 p-3 rounded-full">
            <Search className="w-5 h-5" />
          </button>
        </form>
      </div>
    </section>
  );
}
