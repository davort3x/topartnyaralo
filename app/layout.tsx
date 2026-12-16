import type { Metadata } from 'next';
export const metadata:Metadata={title:'Tópart Nyaraló',description:'Privát vízparti vendégház Sárospatakon.'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="hu"><body>{children}</body></html>}
