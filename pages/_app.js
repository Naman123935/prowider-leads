import '../style.css'
import Link from 'next/link'
import Head from 'next/head'
export default function App({Component,pageProps,router}){
 return <><Head><title>Prowider · Service network</title></Head>
 <header><nav><Link href="/" className="brand"><b>↗</b>Prowider</Link>
 {['request-service','dashboard','test-tools'].map((slug,i)=><Link key={slug} className={router.pathname==='/'+slug?'current':''} href={'/'+slug}>{['Request service','Dashboard','Test tools'][i]}</Link>)}</nav></header>
 <main><Component {...pageProps}/></main></>
}
