import {useEffect,useState,type ReactNode} from 'react';
// Interactive private controls must not exist as inert server-rendered forms.
// Render the same loading placeholder on the server and first client render,
// then mount the lazy child only after React has attached event handlers.
export default function ClientReady({children,message}:{children:ReactNode;message:string}){
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 return ready?<>{children}</>:<p role="status">{message}</p>;
}
