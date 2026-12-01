const HANDLE_RE = /^[A-Za-z0-9_.-]{1,40}$/;

function validateHandle(raw) {

  const handle = typeof raw === "string" ? raw.trim() : "";

  if (!handle) 
    {
    throw Object.assign(new Error("Handle is required"), { status: 400 });

  }
  if (handle.length > 40) {

    throw Object.assign(new Error("Handle must not exceed 40 characters"), { status: 400 });

  }
  if (!HANDLE_RE.test(handle) || handle === "." || handle === "..") {

    throw Object.assign(new Error("Handle may only contain letters, digits, underscores, hyphens and dots"), { status: 400 });
    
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
