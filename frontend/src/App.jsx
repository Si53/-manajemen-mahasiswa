import { useState } from 'react';

function App() {
  const [nama, setNama] = useState('');
  const [nim, setNim] = useState('');

  return (
    <main>
      <h1>Manajemen Data Mahasiswa</h1>
      <label htmlFor="nim">NIM Mahasiswa</label>

<input
  id="nim"
  type="text"
  placeholder="Masukkan NIM"
  value={nim}
  onChange={(event) => setNim(event.target.value)}
/>

<p>NIM yang kamu masukkan: {nim}</p>


      <label htmlFor="nama">Nama Mahasiswa</label>

      <input
        id="nama"
        type="text"
        placeholder="Masukkan nama mahasiswa"
        value={nama}
        onChange={(event) => setNama(event.target.value)}
      />

      <p>Nama yang kamu masukkan: {nama}</p>
    </main>
  );
}

export default App;