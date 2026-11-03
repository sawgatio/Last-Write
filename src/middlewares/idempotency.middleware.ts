import type {Request, Response, NextFunction} from 'express';
import {redis} from '../config/redis.js';

  export async function idempotencyMiddleware (req:Request, res:Response, next:NextFunction){
    const key = req.headers['idempotency-key'];
    if(!key || typeof key !== 'string' || !key.trim()){
      return next();
    }

    const redisKey = `idempotency:${key.trim()}`;

    try{

    const acquired = await redis.set(redisKey, 'IN_PROGRESS','EX',60,'NX');

    if(!acquired){
     const existingData =  await redis.get(redisKey);
     if(existingData == 'IN_PROGRESS'){
      return res.status(409).json({
        success:false,
        error:'Already in progress'
      });
     }
     if(existingData){
      const cached = JSON.parse(existingData);
      res.setHeader('X-Cache-Lookup','HIT');
      return res.status(cached.statusCode).json(cached.body);
     }
    }
    const originalJson = res.json.bind(res);
    res.json = (body: any): Response => {
      res.json = originalJson;
      if(res.statusCode >= 200 && res.statusCode < 300){
        redis.set(redisKey, JSON.stringify({statusCode:res.statusCode, body}), 'EX', 86400);
      }else{
        redis.del(redisKey);
      }
      return originalJson(body);
    };
    next();
  }
    catch(error){
      console.error('Idempotency middleware error:', error);
      next(error);

    }

  }


