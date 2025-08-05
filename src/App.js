import React, { useState, useEffect } from "react";

const API_URL = 'https://api.github.com/repos/ilhamtaufiq/score-keeper/contents/data.json';
const BRANCH = 'main';

const App = () => {
  const [games, setGames] = useState([]);
  const [currentGameId, setCurrentGameId] = useState(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [hallOfFame, setHallOfFame] = useState([]);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Cek login status saat aplikasi dimuat
  useEffect(() => {
    const savedLogin = localStorage.getItem('scoreKeeperLoggedIn');
    if (savedLogin === 'true') {
      setIsLoggedIn(true);
      loadData();
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (username === "ilham" && password === "Cianjur22!") {
      setIsLoggedIn(true);
      localStorage.setItem('scoreKeeperLoggedIn', 'true');
      await loadData();
    } else {
      alert("Username atau password salah!");
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem('scoreKeeperLoggedIn');
  };

  // Fungsi untuk membaca data dari GitHub
  const loadData = async () => {
    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const content = JSON.parse(atob(data.content));
        setGames(content.games || []);
        setHallOfFame(content.hallOfFame || []);
      } else {
        // Jika file tidak ada, buat dengan data kosong
        await saveData([], []);
        setGames([]);
        setHallOfFame([]);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      // Gunakan data lokal jika gagal
      const localData = localStorage.getItem('scoreKeeperLocalData');
      if (localData) {
        const parsed = JSON.parse(localData);
        setGames(parsed.games || []);
        setHallOfFame(parsed.hallOfFame || []);
      } else {
        setGames([]);
        setHallOfFame([]);
      }
    }
    setLoading(false);
  };

  // Fungsi untuk menyimpan data ke GitHub
  const saveData = async (gamesData, hallOfFameData) => {
    try {
      // Pertama, coba dapatkan informasi file untuk mendapatkan SHA
      const response = await fetch(API_URL, {
        headers: {
          'Accept': 'application/vnd.github.v3+json',
        }
      });

      let sha = '';
      if (response.ok) {
        const data = await response.json();
        sha = data.sha;
      }

      // Encode data sebagai base64
      const content = btoa(JSON.stringify({ games: gamesData, hallOfFame: hallOfFameData }, null, 2));
      
      // Kirim data ke GitHub API
      const saveResponse = await fetch(API_URL, {
        method: 'PUT',
        headers: {
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'Update game data',
          content: content,
          branch: BRANCH,
          sha: sha // Ini akan kosong jika file baru, atau SHA jika file sudah ada
        })
      });

      if (!saveResponse.ok) {
        throw new Error('Failed to save data');
      }

      // Simpan juga di localStorage sebagai cadangan
      localStorage.setItem('scoreKeeperLocalData', JSON.stringify({ games: gamesData, hallOfFame: hallOfFameData }));
    } catch (error) {
      console.error('Error saving data:', error);
      // Jika gagal menyimpan ke server, simpan di localStorage
      localStorage.setItem('scoreKeeperLocalData', JSON.stringify({ games: gamesData, hallOfFame: hallOfFameData }));
      alert('Data disimpan secara lokal. Gagal menyimpan ke server.');
    }
  };

  const createNewGame = async () => {
    const newGame = {
      id: Date.now(),
      players: [],
      winner: null,
      createdAt: new Date().toLocaleString(),
    };
    
    const updatedGames = [...games, newGame];
    setGames(updatedGames);
    setCurrentGameId(newGame.id);
    
    await saveData(updatedGames, hallOfFame);
  };

  const getCurrentGame = () => {
    return games.find(game => game.id === currentGameId);
  };

  const addPlayer = async () => {
    if (!newPlayerName.trim() || !currentGameId) return;

    const game = getCurrentGame();
    if (game.players.some(player => player.name === newPlayerName.trim())) {
      alert("Nama pemain sudah ada!");
      return;
    }

    const updatedGame = {
      ...game,
      players: [
        ...game.players,
        { id: Date.now(), name: newPlayerName.trim(), score: 0, history: [] }
      ]
    };

    const updatedGames = games.map(g => g.id === currentGameId ? updatedGame : g);
    setGames(updatedGames);
    setNewPlayerName("");
    
    await saveData(updatedGames, hallOfFame);
  };

  const updateScore = async (playerId, points) => {
    if (!currentGameId || !points || isNaN(points)) return;

    const game = getCurrentGame();
    const playerIndex = game.players.findIndex(p => p.id === playerId);
    
    if (playerIndex === -1) return;

    const currentPlayer = game.players[playerIndex];
    const newScore = currentPlayer.score + parseInt(points);
    
    const updatedPlayers = game.players.map((p, index) => {
      if (p.id === playerId) {
        return {
          ...p,
          score: newScore,
          history: [...p.history, { from: p.score, to: newScore, timestamp: new Date().toLocaleTimeString() }]
        };
      }
      return p;
    });

    // Check if there's a winner
    const winner = updatedPlayers.find(p => p.score >= 1000);
    
    const updatedGame = {
      ...game,
      players: updatedPlayers,
      winner: winner ? { ...winner } : null
    };

    const updatedGames = games.map(g => g.id === currentGameId ? updatedGame : g);
    setGames(updatedGames);

    // If there's a winner, update hall of fame
    if (winner) {
      const updatedHallOfFame = [...hallOfFame];
      const existingWinner = updatedHallOfFame.find(p => p.name === winner.name);
      
      if (existingWinner) {
        const newHallOfFame = updatedHallOfFame.map(p => 
          p.name === winner.name 
            ? { ...p, wins: p.wins + 1, lastWin: new Date().toLocaleDateString() }
            : p
        );
        setHallOfFame(newHallOfFame);
        await saveData(updatedGames, newHallOfFame);
      } else {
        const newHallOfFame = [
          ...updatedHallOfFame,
          {
            name: winner.name,
            wins: 1,
            lastWin: new Date().toLocaleDateString()
          }
        ];
        setHallOfFame(newHallOfFame);
        await saveData(updatedGames, newHallOfFame);
      }
    } else {
      await saveData(updatedGames, hallOfFame);
    }
  };

  const resetPlayerScore = async (playerId) => {
    if (!currentGameId) return;

    const game = getCurrentGame();
    const playerIndex = game.players.findIndex(p => p.id === playerId);
    
    if (playerIndex === -1) return;

    const currentPlayer = game.players[playerIndex];
    
    // Cek apakah ada pemain lain dengan skor lebih tinggi
    const hasHigherScore = game.players.some(p => p.id !== playerId && p.score > currentPlayer.score);
    
    if (!hasHigherScore) {
      alert("Tidak bisa mereset skor karena pemain ini memiliki skor tertinggi atau sama tertinggi!");
      return;
    }

    const updatedPlayers = game.players.map((p, index) => {
      if (p.id === playerId) {
        return {
          ...p,
          score: 0,
          history: [...p.history, { 
            from: p.score, 
            to: 0, 
            timestamp: new Date().toLocaleTimeString(), 
            reason: "reset_by_rule" 
          }]
        };
      }
      return p;
    });

    const updatedGame = {
      ...game,
      players: updatedPlayers,
      winner: updatedGame.players.find(p => p.score >= 1000) || null
    };

    const updatedGames = games.map(g => g.id === currentGameId ? updatedGame : g);
    setGames(updatedGames);
    
    await saveData(updatedGames, hallOfFame);
  };

  const resetGame = async () => {
    if (!currentGameId) return;

    const updatedGames = games.map(game => {
      if (game.id === currentGameId) {
        return {
          ...game,
          players: game.players.map(p => ({
            ...p,
            score: 0,
            history: []
          })),
          winner: null
        };
      }
      return game;
    });

    setGames(updatedGames);
    await saveData(updatedGames, hallOfFame);
  };

  const deleteGame = async (gameId) => {
    const updatedGames = games.filter(game => game.id !== gameId);
    setGames(updatedGames);
    
    if (currentGameId === gameId) {
      setCurrentGameId(null);
    }
    
    await saveData(updatedGames, hallOfFame);
  };

  const currentGame = getCurrentGame();

  // Sort hall of fame by wins (descending)
  const sortedHallOfFame = [...hallOfFame].sort((a, b) => b.wins - a.wins);

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Score Keeper</h1>
            <p className="text-gray-600">Masuk untuk mengakses aplikasi</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <button
              type="submit"
              className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              Masuk
            </button>
          </form>
          
          <div className="mt-4 text-center text-sm text-gray-500">
            <p>Credential:</p>
            <p><strong>Username:</strong> ilham</p>
            <p><strong>Password:</strong> Cianjur22!</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">Score Keeper</h1>
            <p className="text-gray-600">Aplikasi untuk menghitung nilai pertandingan</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={loadData}
              disabled={loading}
              className="bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white px-4 py-2 rounded-lg transition-colors text-sm"
            >
              {loading ? 'Memuat...' : 'Refresh Data'}
            </button>
            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg transition-colors text-sm"
            >
              Keluar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Game Section */}
          <div className="lg:col-span-2">
            {/* Game List */}
            <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
              <h2 className="text-2xl font-semibold text-gray-800 mb-4">Daftar Pertandingan</h2>
              
              {games.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Belum ada pertandingan. Buat pertandingan baru!
                </div>
              ) : (
                <div className="grid gap-4">
                  {games.map(game => (
                    <div key={game.id} className={`p-4 rounded-lg border-2 transition-all ${
                      currentGameId === game.id 
                        ? 'border-blue-500 bg-blue-50' 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-gray-800">Pertandingan #{game.id.toString().slice(-4)}</h3>
                          <p className="text-sm text-gray-500">Dibuat: {game.createdAt}</p>
                          <p className="text-sm text-gray-600 mt-1">
                            Pemain: {game.players.length} | 
                            {game.winner ? ` Pemenang: ${game.winner.name}` : ` Status: Berlangsung`}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setCurrentGameId(game.id)}
                            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm"
                          >
                            Buka
                          </button>
                          <button
                            onClick={() => deleteGame(game.id)}
                            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={createNewGame}
                className="w-full mt-4 bg-green-500 hover:bg-green-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Buat Pertandingan Baru
              </button>
            </div>

            {/* Current Game View */}
            {currentGame && (
              <div className="bg-white rounded-xl shadow-lg overflow-hidden">
                <div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-6 text-white">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold">Pertandingan #{currentGame.id.toString().slice(-4)}</h2>
                      <p className="text-blue-100">Pemenang: Pertama mencapai 1000 poin</p>
                    </div>
                    <button
                      onClick={resetGame}
                      className="bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg transition-colors text-sm"
                    >
                      Reset Pertandingan
                    </button>
                  </div>
                </div>

                <div className="p-6">
                  {/* Add Player Form */}
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <h3 className="font-semibold text-gray-800 mb-3">Tambah Pemain</h3>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newPlayerName}
                        onChange={(e) => setNewPlayerName(e.target.value)}
                        placeholder="Nama pemain..."
                        className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        onKeyPress={(e) => e.key === 'Enter' && addPlayer()}
                      />
                      <button
                        onClick={addPlayer}
                        className="px-6 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>

                  {/* Players List */}
                  {currentGame.players.length === 0 ? (
                    <div className="text-center py-12 text-gray-500">
                      Belum ada pemain. Tambahkan pemain untuk memulai pertandingan.
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2">
                      {currentGame.players.map(player => (
                        <div key={player.id} className="bg-white border-2 border-gray-200 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow">
                          <div className="text-center">
                            <h3 className="font-semibold text-gray-800 mb-2">{player.name}</h3>
                            <div className={`text-3xl font-bold mb-3 ${
                              player.score >= 1000 ? 'text-green-600' : 
                              player.score >= 100 ? 'text-blue-600' : 'text-gray-600'
                            }`}>
                              {player.score}
                            </div>
                            
                            {player.score >= 1000 && (
                              <div className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-semibold mb-3">
                                PEMENANG!
                              </div>
                            )}
                            
                            <div className="space-y-2">
                              <input
                                type="number"
                                placeholder="Tambah poin"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                onKeyPress={(e) => {
                                  if (e.key === 'Enter') {
                                    updateScore(player.id, e.target.value);
                                    e.target.value = '';
                                  }
                                }}
                              />
                              <button
                                onClick={(e) => {
                                  const input = e.currentTarget.previousElementSibling;
                                  updateScore(player.id, input.value);
                                  input.value = '';
                                }}
                                className="w-full bg-blue-500 hover:bg-blue-600 text-white text-sm py-2 px-4 rounded-lg transition-colors"
                              >
                                Tambah Poin
                              </button>
                              
                              {/* Reset Score Button */}
                              <button
                                onClick={() => resetPlayerScore(player.id)}
                                disabled={currentGame.players.every(p => p.id === player.id || p.score <= player.score)}
                                className="w-full bg-red-500 hover:bg-red-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-sm py-2 px-4 rounded-lg transition-colors"
                              >
                                Reset Skor
                              </button>
                              
                              <p className="text-xs text-gray-500">
                                {currentGame.players.every(p => p.id === player.id || p.score <= player.score) 
                                  ? "Tidak bisa reset (skor tertinggi)" 
                                  : "Reset jika sudah dilampaui"}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Game Rules */}
                  <div className="mt-8 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                    <h3 className="font-semibold text-amber-800 mb-2">Aturan Permainan:</h3>
                    <ul className="text-amber-700 text-sm space-y-1">
                      <li>• Pemenang adalah pemain pertama yang mencapai 1000 poin</li>
                      <li>• Tombol "Reset Skor" hanya aktif jika skor pemain sudah dilampaui oleh pemain lain</li>
                      <li>• Pemain dengan skor tertinggi tidak bisa mereset skornya sendiri</li>
                      <li>• Setiap pemain dimulai dengan 0 poin</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {!currentGameId && games.length > 0 && (
              <div className="text-center mt-8 text-gray-500">
                Pilih pertandingan dari daftar untuk melanjutkan
              </div>
            )}
          </div>

          {/* Hall of Fame */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-8">
              <div className="flex items-center gap-2 mb-4">
                <svg className="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
                <h2 className="text-2xl font-semibold text-gray-800">Hall of Fame</h2>
              </div>
              
              {sortedHallOfFame.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Belum ada pemenang. Mainkan pertandingan untuk menambahkan pemenang!
                </div>
              ) : (
                <div className="space-y-3">
                  {sortedHallOfFame.map((player, index) => (
                    <div key={player.name} className="border-2 border-yellow-200 rounded-lg p-4 bg-yellow-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                            index === 0 ? 'bg-yellow-500' : 
                            index === 1 ? 'bg-gray-400' : 
                            index === 2 ? 'bg-amber-600' : 'bg-blue-500'
                          }`}>
                            {index + 1}
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-800">{player.name}</h3>
                            <p className="text-sm text-gray-600">Menang: {player.wins} kali</p>
                            <p className="text-xs text-gray-500">Terakhir menang: {player.lastWin}</p>
                          </div>
                        </div>
                        <div className={`text-2xl font-bold ${
                          index === 0 ? 'text-yellow-600' : 
                          index === 1 ? 'text-gray-600' : 
                          index === 2 ? 'text-amber-700' : 'text-blue-600'
                        }`}>
                          {player.wins}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sortedHallOfFame.length > 0 && (
                <button
                  onClick={async () => {
                    if (window.confirm('Apakah Anda yakin ingin menghapus semua data Hall of Fame?')) {
                      const updatedHallOfFame = [];
                      setHallOfFame(updatedHallOfFame);
                      await saveData(games, updatedHallOfFame);
                    }
                  }}
                  className="w-full mt-6 bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg text-sm transition-colors"
                >
                  Hapus Semua Data Hall of Fame
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;