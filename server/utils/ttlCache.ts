// export function RefreshOptions = { forcedRefresh ?: boolean};

export function createTtlCache<T>(ttlMs : number = 5 * 60 * 1000){

    const cache = new Map<string, {
      value : T;
      expiresAT : number;
    }> ();

    const pending = new Map<string, Promise<T>>();

  
    async function get(
      key : string,
      load : () => Promise<T>,
      forcedRefresh : boolean = false
    )
    : Promise<T> {

      const running = pending.get(key);

      if(running){
        return running;
      }

      const cached = cache.get(key);

      if(!forcedRefresh && cached && cached.expiresAT > Date.now()){
        return cached.value;
      }

      const request = load();

      pending.set(key, request);

      try{
        const data = await request;
        
        cache.set(key, {
          value : data,
          expiresAT : Date.now() + ttlMs
        })

        return data
      }
      finally{
        pending.delete(key);
    }
  }
  return {get};
}