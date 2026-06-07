/**
 * BTCGO
 *
 * Modulo : Database
 */

package core

import (
	"btcgo/cmd/utils"
	"log"
	"os"
	"path/filepath"
	"sync/atomic"
	"time"

	badger "github.com/dgraph-io/badger/v4"
)

type dbase struct {
	dbConn  *badger.DB
	DBName  string
	isStart bool
}

// Criar instancia
func NewDatabase() *dbase {
	return &dbase{
		isStart: false,
	}
}

// Start
func (db *dbase) Start(carteira string) {
	rootDir, _ := utils.GetPath()
	op := badger.DefaultOptions(filepath.Join(rootDir, "db", carteira+".db"))
	op.Logger = nil
	dbo, err := badger.Open(op)
	if err != nil {
		log.Fatal(err)
	}
	db.dbConn = dbo
	db.isStart = true
}

// Add Key to DB
func (db *dbase) InsertKey(key string) error {
	err := db.dbConn.Update(func(tx *badger.Txn) error {
		err := tx.Set([]byte(key), []byte(time.Now().Format("2006-01-02 15:04:05")))
		return err
	})
	if err == nil {
		atomic.AddInt64(&App.DBCachedKeysCount, 1)
	}
	return err
}

// Verify if Exist key
func (db *dbase) ExistKey(key string) bool {
	err := db.dbConn.View(func(tx *badger.Txn) error {
		_, err := tx.Get([]byte(key))
		return err
	})
	return err == nil
}

// Delete Db
func (db *dbase) Remove(carteira string) error {
	rootDir, _ := utils.GetPath()
	return os.RemoveAll(filepath.Join(rootDir, "db", carteira+".db"))
}

// Stop
func (db *dbase) Stop() {
	if db.isStart {
		db.dbConn.Close()
		db.isStart = false
	}
}

// CountKeys retorna o número total de chaves salvas no BadgerDB ativo
func (db *dbase) CountKeys() int {
	if !db.isStart || db.dbConn == nil {
		return 0
	}
	count := 0
	db.dbConn.View(func(txn *badger.Txn) error {
		opts := badger.DefaultIteratorOptions
		opts.PrefetchValues = false
		it := txn.NewIterator(opts)
		defer it.Close()
		for it.Rewind(); it.Valid(); it.Next() {
			count++
		}
		return nil
	})
	return count
}

// Compact executa a compactação e coleta de lixo do log do BadgerDB
func (db *dbase) Compact() {
	if !db.isStart || db.dbConn == nil {
		return
	}
	for {
		err := db.dbConn.RunValueLogGC(0.5)
		if err != nil {
			break
		}
	}
}
