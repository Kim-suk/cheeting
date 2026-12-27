import client from "./client";

export async function uploadImage(file, signal) {
  const formData = new FormData();
  formData.append("file", file);
  if (import.meta.env.DEV) {
    console.debug("[uploadImage] file selected", {
      name: file?.name,
      type: file?.type,
      size: file?.size
    });
  }
  const { data } = await client.post("/upload/image", formData, signal ? { signal, timeout: 60000 } : {});
  if (import.meta.env.DEV) {
    console.debug("[uploadImage] response", data);
  }
  return data;
}

export async function uploadFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await client.post("/upload/file", formData);
  return data;
}
