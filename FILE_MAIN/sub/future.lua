function Wrap(Chunk, Upvalues, Env)
	local function Wrap_func(...)
	  local Instr = Chunk[1]
	  local Proto = Chunk[2]
	  local Params = Chunk[3]
	  local JunkZero = 0
	  local _R = _R
	  local VIP = 1
	  local Top = -1
	  local Vararg = {}
	  local Args = {...}
	  local PCount = select('#', ...) - 1
	  local Lupvals = {}
	  local Stk = LOADK()
	end
	return Wrap_func
end