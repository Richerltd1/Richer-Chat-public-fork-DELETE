import { createClient } from '@supabase/supabase-js';

export function createStaffAuth(config,factory=createClient) {
  if(!config?.url || !config?.publishableKey)throw new Error('AUTH_NOT_CONFIGURED');
  const client=factory(config.url,config.publishableKey,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}});
  let signedOut=false;
  return {
    async signIn(email,password) {
      const {data,error}=await client.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
      if(error || !data?.session?.access_token)throw new Error('LOGIN_FAILED');
      signedOut=false;
    },
    async accessToken() {
      if(signedOut)return null;
      const {data,error}=await client.auth.getSession();
      if(error)return null;
      return data?.session?.access_token||null;
    },
    async signOut() {
      signedOut=true;
      // Clear this tab first; do not log other devices out. Provider refresh-token
      // revocation is best effort. Already-issued JWTs expire separately.
      try {const {error}=await client.auth.signOut({scope:'local'});return !error;}
      catch{return false;}
    },
    onSignedOut(callback) {
      const {data}=client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){signedOut=true;queueMicrotask(callback);}});
      return ()=>data.subscription.unsubscribe();
    },
  };
}
