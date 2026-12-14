import Link from 'next/link';
import { SpatialCard3D } from '@/components/spatial/SpatialCard3D';

export default function NotFound() {
  return (
    <main className="spatial-perspective flex min-h-dvh items-center justify-center p-6">
      <SpatialCard3D elevated className="w-full max-w-md p-6 text-center sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A867B]">
          404 • genealo
        </p>
        <h1 className="mt-2 text-xl font-semibold text-[#1F1E1B]">
          Nie znaleziono takiej strony w kronice
        </h1>
        <p className="mt-2 text-xs text-[#57544C]">
          Sprawdź adres zaproszenia albo wróć do głównego widoku drzewa.
        </p>
        <div className="mt-5 flex justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center justify-center rounded-2xl bg-[#1F1E1B] px-5 text-sm font-medium text-[#F7F3E6]"
          >
            Wróć do drzewa
          </Link>
        </div>
      </SpatialCard3D>
    </main>
  );
}
