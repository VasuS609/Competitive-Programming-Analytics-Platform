const HANDLE_RE = /^[A-Za-z0-9_.-]{1,40}$/;

function validateHandle(raw) {

  const handle = typeof raw === "string" ? raw.trim() : "";

  if (!handle) 
    {
    const e = new Error("Handle is required");
    e.status = 400;
    throw e;

  }
  if (handle.length > 40) {

    const e = new Error("Handle must not exceed 40 characters");
    e.status = 400;
    throw e;

  }
  if (!HANDLE_RE.test(handle) || handle === "." || handle === "..") {

    const e = new Error("Handle may only contain letters, digits, underscores, hyphens and dots");
    e.status = 400;
    throw e;
    
  }
  return handle;
}

function validateHandleMiddleware(req, res, next) {
  try {

    req.params.handle = validateHandle(req.params.handle);
    next();

  } catch (err) {

    res.status(err.status || 400).json({ error: err.message });

  }
}

module.exports = { validateHandle, validateHandleMiddleware };
