import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import './App.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3000';

// Page d'accueil avec choix BOAMP ou TUNEPS
function HomePage({ user, onLogout }) {
  const navigate = useNavigate();

  return (
    <div className="App">
      <div className="dashboard">
        <header className="dashboard-header">
          <div className="logo">T</div>
          <h1>Tunipages - Extraction Offres</h1>
          <div className="user-info">
            <span>{user.email}</span>
            <button onClick={onLogout} className="logout-btn">
              Deconnexion
            </button>
          </div>
        </header>

        <main className="dashboard-content home-content">
          <h2 className="home-title">Choisissez une source d'extraction</h2>
          <div className="source-cards">
            <div className="source-card boamp" onClick={() => navigate('/boamp')}>
              <div className="source-icon">FR</div>
              <h3>BOAMP</h3>
              <p>Bulletin Officiel des Annonces des Marches Publics</p>
              <span className="source-country">France</span>
            </div>
            <div className="source-card tuneps" onClick={() => navigate('/tuneps')}>
              <div className="source-icon">TN</div>
              <h3>TUNEPS</h3>
              <p>Tunisia Online E-Procurement System</p>
              <span className="source-country">Tunisie</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// Composant commun pour les pages d'extraction
function ExtractionPage({ source, user, token, onLogout }) {
  const [dateDebut, setDateDebut] = useState('');
  const [dateFin, setDateFin] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [scrapeSuccess, setScrapeSuccess] = useState('');

  const [offres, setOffres] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingOffres, setLoadingOffres] = useState(false);

  const [offresValidees, setOffresValidees] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [paginationValidees, setPaginationValidees] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingValidees, setLoadingValidees] = useState(false);

  const [selectedOffres, setSelectedOffres] = useState([]);
  const [showPopup, setShowPopup] = useState(false);
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState('');
  const [sendError, setSendError] = useState('');

  const sourceConfig = {
    boamp: {
      name: 'BOAMP',
      title: 'Extraction BOAMP (France)',
      endpoint: '/api/offres/scrape',
      color: '#0f3460'
    },
    tuneps: {
      name: 'TUNEPS',
      title: 'Extraction TUNEPS (Tunisie)',
      endpoint: '/api/offres/scrape-tuneps',
      color: '#c8102e'
    }
  };

  const config = sourceConfig[source];

  useEffect(() => {
    fetchOffres(1);
    fetchOffresValidees(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  const fetchOffres = async (page) => {
    setLoadingOffres(true);
    try {
      console.log(`Fetching offres: page=${page}, source=${source.toUpperCase()}`);
      const response = await fetch(`${API_URL}/api/offres?page=${page}&limit=20&source=${source.toUpperCase()}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        console.log(`Received ${data.offres.length} offres, total: ${data.pagination.total}`);
        setOffres(data.offres);
        setPagination(data.pagination);
      } else {
        console.error('Error fetching offres:', response.status);
      }
    } catch (err) {
      console.error('Erreur chargement offres:', err);
    } finally {
      setLoadingOffres(false);
    }
  };

  const fetchOffresValidees = async (page) => {
    setLoadingValidees(true);
    try {
      const response = await fetch(`${API_URL}/api/offres/validees?page=${page}&limit=20&source=${source.toUpperCase()}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setOffresValidees(data.offres);
        setPaginationValidees(data.pagination);
      }
    } catch (err) {
      console.error('Erreur chargement offres validees:', err);
    } finally {
      setLoadingValidees(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await fetch(`${API_URL}/api/offres/comptes`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      }
    } catch (err) {
      console.error('Erreur chargement comptes:', err);
    }
  };

  const handleScrape = async (e) => {
    e.preventDefault();
    setScrapeError('');
    setScrapeSuccess('');
    setScraping(true);

    try {
      let endpoint, body;
      
      if (source === 'tuneps') {
        // Pour Tuneps, utiliser la nouvelle route d'extraction
        endpoint = '/api/tuneps/extract';
        body = JSON.stringify({ date: dateDebut }); // Tuneps utilise une seule date
      } else {
        // Pour BOAMP, utiliser l'ancienne route
        endpoint = config.endpoint;
        body = JSON.stringify({ dateDebut, dateFin });
      }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: body,
      });

      const data = await response.json();

      if (response.ok) {
        if (source === 'tuneps') {
          setScrapeSuccess(`TUNEPS: ${data.message}`);
        } else {
          setScrapeSuccess(`${config.name}: ${data.total} annonces extraites, ${data.savedCount} sauvegardees`);
        }
        // Recharger les données avec la pagination
        await fetchOffres(1);
        setSelectedOffres([]);
      } else {
        setScrapeError(data.error || `Erreur lors du scraping ${config.name}`);
      }
    } catch (err) {
      setScrapeError('Erreur de connexion au serveur');
    } finally {
      setScraping(false);
    }
  };

  const handleSelectOffre = (offreId) => {
    setSelectedOffres(prev =>
      prev.includes(offreId) ? prev.filter(id => id !== offreId) : [...prev, offreId]
    );
  };

  const handleSelectAll = () => {
    if (selectedOffres.length === offres.length) {
      setSelectedOffres([]);
    } else {
      setSelectedOffres(offres.map(o => o.id));
    }
  };

  const handleOpenPopup = () => {
    if (selectedOffres.length === 0) {
      alert('Veuillez selectionner au moins une offre');
      return;
    }
    fetchUsers();
    setShowPopup(true);
    setSendSuccess('');
    setSendError('');
  };

  const handleClosePopup = () => {
    setShowPopup(false);
    setSelectedUser(null);
    setSendSuccess('');
    setSendError('');
  };

  const handleSend = async () => {
    if (!selectedUser) {
      setSendError('Veuillez selectionner un destinataire');
      return;
    }

    setSending(true);
    setSendError('');

    try {
      const response = await fetch(`${API_URL}/api/offres/assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          offreIds: selectedOffres,
          userId: selectedUser
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSendSuccess(data.message);
        setSelectedOffres([]);
        await fetchOffres(pagination.page);
        await fetchOffresValidees(1);
        setTimeout(() => handleClosePopup(), 2000);
      } else {
        setSendError(data.error || 'Erreur lors de l\'envoi');
      }
    } catch (err) {
      setSendError('Erreur de connexion au serveur');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteAll = async () => {
    if (!window.confirm(`Supprimer toutes les offres ${config.name} en attente ?`)) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/offres?source=${source.toUpperCase()}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.ok) {
        setOffres([]);
        setSelectedOffres([]);
        setPagination({ page: 1, totalPages: 1, total: 0 });
        setScrapeSuccess('Offres supprimees');
      }
    } catch (err) {
      setScrapeError('Erreur lors de la suppression');
    }
  };

  return (
    <div className="App">
      <div className="dashboard">
        <header className="dashboard-header">
          <div className="logo">T</div>
          <nav className="nav-links">
            <Link to="/" className="nav-link">Accueil</Link>
            <Link to="/boamp" className={`nav-link ${source === 'boamp' ? 'active' : ''}`}>BOAMP</Link>
            <Link to="/tuneps" className={`nav-link ${source === 'tuneps' ? 'active' : ''}`}>TUNEPS</Link>
          </nav>
          <div className="user-info">
            <span>{user.email}</span>
            <button onClick={onLogout} className="logout-btn">Deconnexion</button>
          </div>
        </header>

        <main className="dashboard-content">
          <div className="scrape-section" style={{ borderTop: `4px solid ${config.color}` }}>
            <h2>{config.title}</h2>
            <p className="description">Selectionnez une periode pour extraire les annonces</p>

            <form onSubmit={handleScrape} className="scrape-form">
              <div className="date-inputs">
                <div className="form-group">
                  <label>{source === 'tuneps' ? 'Date d\'extraction' : 'Date debut'}</label>
                  <input
                    type="date"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    required
                  />
                </div>
                {source !== 'tuneps' && (
                  <div className="form-group">
                    <label>Date fin</label>
                    <input
                      type="date"
                      value={dateFin}
                      onChange={(e) => setDateFin(e.target.value)}
                      required
                    />
                  </div>
                )}
              </div>

              {scrapeError && <div className="error">{scrapeError}</div>}
              {scrapeSuccess && <div className="success">{scrapeSuccess}</div>}

              <div className="scrape-buttons">
                <button
                  type="submit"
                  className={`scrape-btn ${source}`}
                  disabled={scraping}
                >
                  {scraping ? 'Extraction...' : `Extraire ${config.name}`}
                </button>
                <button
                  type="button"
                  className="delete-all-btn"
                  onClick={handleDeleteAll}
                  disabled={scraping}
                >
                  Vider
                </button>
              </div>
            </form>
          </div>

          <div className="tables-container">
            {/* Offres en attente */}
            <div className="results-section attente">
              <div className="results-header">
                <h2>Offres {config.name} en attente</h2>
                <div className="results-actions">
                  <span className="results-count">{pagination.total} offres (page {pagination.page}/{pagination.totalPages})</span>
                  {selectedOffres.length > 0 && (
                    <span className="selected-count">{selectedOffres.length} selectionnee(s)</span>
                  )}
                  <button
                    className="send-btn"
                    onClick={handleOpenPopup}
                    disabled={selectedOffres.length === 0}
                  >
                    Envoyer ({selectedOffres.length})
                  </button>
                </div>
              </div>

              {loadingOffres ? (
                <div className="loading">Chargement...</div>
              ) : (
                <div className="results-table">
                  <table>
                    <thead>
                      <tr>
                        <th>
                          <input
                            type="checkbox"
                            checked={selectedOffres.length === offres.length && offres.length > 0}
                            onChange={handleSelectAll}
                          />
                        </th>
                        <th>Référence</th>
                        <th>Titre</th>
                        <th>Promoteur</th>
                        {source === 'tuneps' ? <th>Région</th> : null}
                        <th>Publication</th>
                        <th>Date Limite</th>
                        {source === 'boamp' ? <th>Validité</th> : null}
                        <th>Details</th>
                        <th>PDF</th>
                      </tr>
                    </thead>
                    <tbody>
                      {offres.map((item) => (
                        <tr key={item.id} className={selectedOffres.includes(item.id) ? 'selected' : ''}>
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedOffres.includes(item.id)}
                              onChange={() => handleSelectOffre(item.id)}
                            />
                          </td>
                          <td>{item.reference_number || item.source_id}</td>
                          <td className="objet-cell" title={item.title}>{item.title}</td>
                          <td>{item.promoter_name || '-'}</td>
                          {source === 'tuneps' ? <td>{item.region || '-'}</td> : null}
                          <td>{item.publication_date?.split('T')[0]}</td>
                          <td>{item.expiration_date?.split('T')[0] || '-'}</td>
                          {source === 'boamp' ? <td>{item.offer_validity_periode !== null && item.offer_validity_periode !== undefined ? `${item.offer_validity_periode}j` : '-'}</td> : null}
                          <td>
                            {item.url && (
                              <a href={item.url} target="_blank" rel="noopener noreferrer">Voir</a>
                            )}
                          </td>
                          <td>
                            {item.pdf_url && source === 'boamp' && (
                              <a href={item.pdf_url} target="_blank" rel="noopener noreferrer" className="pdf-link">PDF</a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {/* Pagination pour offres en attente */}
                  {pagination.totalPages > 1 && (
                    <div className="pagination">
                      <button 
                        onClick={() => fetchOffres(pagination.page - 1)}
                        disabled={pagination.page === 1}
                      >
                        Précédent
                      </button>
                      <span>Page {pagination.page} sur {pagination.totalPages}</span>
                      <button 
                        onClick={() => fetchOffres(pagination.page + 1)}
                        disabled={pagination.page === pagination.totalPages}
                      >
                        Suivant
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Offres validees */}
            <div className="results-section validees">
              <div className="results-header">
                <h2>Offres {config.name} validees</h2>
                <div className="results-actions">
                  <span className="results-count">{paginationValidees.total} offres (page {paginationValidees.page}/{paginationValidees.totalPages})</span>
                </div>
              </div>

              {loadingValidees ? (
                <div className="loading">Chargement...</div>
              ) : (
                <div className="results-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Titre</th>
                        <th>Promoteur</th>
                        <th>Envoye par</th>
                        <th>Date</th>
                        <th>ID</th>
                      </tr>
                    </thead>
                    <tbody>
                      {offresValidees.map((item) => (
                        <tr key={item.id} className="validated">
                          <td className="objet-cell" title={item.title}>{item.title}</td>
                          <td>{item.promoter_name}</td>
                          <td>{item.compte_nom}</td>
                          <td>{item.validated_at?.split('T')[0]}</td>
                          <td>{item.tender_id}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {/* Pagination pour offres validées */}
                  {paginationValidees.totalPages > 1 && (
                    <div className="pagination">
                      <button 
                        onClick={() => fetchOffresValidees(paginationValidees.page - 1)}
                        disabled={paginationValidees.page === 1}
                      >
                        Précédent
                      </button>
                      <span>Page {paginationValidees.page} sur {paginationValidees.totalPages}</span>
                      <button 
                        onClick={() => fetchOffresValidees(paginationValidees.page + 1)}
                        disabled={paginationValidees.page === paginationValidees.totalPages}
                      >
                        Suivant
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Popup d'envoi */}
      {showPopup && (
        <div className="popup-overlay" onClick={handleClosePopup}>
          <div className="popup" onClick={(e) => e.stopPropagation()}>
            <div className="popup-header">
              <h3>Envoyer les offres {config.name}</h3>
              <button className="popup-close" onClick={handleClosePopup}>&times;</button>
            </div>
            <div className="popup-content">
              <p>{selectedOffres.length} offre(s) selectionnee(s)</p>
              <label>Choisir le compte:</label>
              <div className="users-list">
                {users.map((compte) => (
                  <div
                    key={compte.id}
                    className={`user-item ${selectedUser === compte.id ? 'selected' : ''}`}
                    onClick={() => setSelectedUser(compte.id)}
                  >
                    <input
                      type="radio"
                      checked={selectedUser === compte.id}
                      onChange={() => setSelectedUser(compte.id)}
                    />
                    <span className="compte-nom">{compte.nom}</span>
                  </div>
                ))}
              </div>
              {sendError && <div className="error">{sendError}</div>}
              {sendSuccess && <div className="success">{sendSuccess}</div>}
            </div>
            <div className="popup-footer">
              <button className="cancel-btn" onClick={handleClosePopup}>Annuler</button>
              <button
                className="confirm-btn"
                onClick={handleSend}
                disabled={sending || !selectedUser}
              >
                {sending ? 'Envoi...' : 'Envoyer'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Composant principal avec authentification
function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API_URL}/profile`, {
          headers: { 'Authorization': `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        } else {
          handleLogout();
        }
      } catch (err) {
        handleLogout();
      }
    };

    if (token) {
      fetchProfile();
    }
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setUser(data.user);
        setEmail('');
        setPassword('');
      } else {
        setError(data.error || 'Email ou mot de passe incorrect');
      }
    } catch (err) {
      setError('Erreur de connexion au serveur');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
  };

  if (user) {
    return (
      <Router>
        <Routes>
          <Route path="/" element={<HomePage user={user} onLogout={handleLogout} />} />
          <Route path="/boamp" element={<ExtractionPage source="boamp" user={user} token={token} onLogout={handleLogout} />} />
          <Route path="/tuneps" element={<ExtractionPage source="tuneps" user={user} token={token} onLogout={handleLogout} />} />
        </Routes>
      </Router>
    );
  }

  // Page de login
  return (
    <div className="App login-page">
      <div className="container">
        <div className="logo">T</div>
        <h1>Tunipages</h1>
        <p className="subtitle">Connectez-vous a votre compte</p>

        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              placeholder="exemple@tunipages.tn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Mot de passe</label>
            <input
              type="password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <div className="error">{error}</div>}
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default App;
