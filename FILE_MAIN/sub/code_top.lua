InstructionTable = loadstring("return" .. readfile("filedump.lua"))()

function LOADK()
  return setmetatable({}, {
    __call = function(self, index, newindex)
      self[index] = newindex
    end
  })
end

[[WATER MARK]]

[[WRAP_CHUNK_9282727]]