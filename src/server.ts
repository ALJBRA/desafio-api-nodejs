import { server, port } from "./app.ts"

server.listen({ port }).then(() => {
    console.log(`HTTP server running on port ${port}!`)
});